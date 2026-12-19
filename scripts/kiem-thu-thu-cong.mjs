// Kiểm thử thủ công bằng trình duyệt thật trên bản đang chạy.
// Cách dùng: APP_URL=http://localhost:3000 node scripts/kiem-thu-thu-cong.mjs
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
let passed = 0;
let failed = 0;
function check(name, ok, detail = "") {
  if (ok) { passed++; console.log("ĐẠT  ", name, detail); }
  else { failed++; console.log("HỎNG ", name, detail); }
}
function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cache = path.join(os.homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(cache)) {
    for (const dir of fs.readdirSync(cache).sort().reverse()) {
      const candidate = path.join(cache, dir, "chrome-linux64/chrome");
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

const browser = await chromium.launch({ executablePath: findChromium(), args: ["--no-sandbox"] });

async function login(email, password) {
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await context.newPage();
  await page.goto(BASE + "/dang-nhap");
  await page.fill("#email", email);
  await page.fill("#matKhau", password);
  await page.click('button[type="submit"]');
  await page.waitForLoadState("networkidle").catch(() => {});
  return { context, page };
}

// 1. Đăng nhập sai bị từ chối
{
  const { context, page } = await login("truongphong@phongmarketing.local", "sai-mat-khau");
  const text = await page.textContent("body");
  check("Đăng nhập sai bị từ chối", page.url().includes("/dang-nhap") && text.includes("chưa đúng"));
  await context.close();
}

// 2. Trưởng phòng đăng nhập đúng, lấy biểu mẫu "Duyệt xong" của một việc chờ duyệt
const tp = await login("truongphong@phongmarketing.local", "Marketing@2026");
check("Trưởng phòng đăng nhập đúng vào Tổng quan", tp.page.url() === BASE + "/");
await tp.page.goto(BASE + "/viec?trangThai=duyet");
const approveForm = await tp.page.evaluate(() => {
  const forms = [...document.querySelectorAll("form")];
  const form = forms.find((f) => f.textContent.includes("Duyệt xong"));
  if (!form) return null;
  const data = {};
  for (const [k, v] of new FormData(form).entries()) data[k] = String(v);
  return { action: form.getAttribute("action") ?? "/viec", data };
});
check("Tìm thấy biểu mẫu duyệt việc của trưởng phòng", Boolean(approveForm));

// 3. Vai trò thường gửi thẳng biểu mẫu duyệt việc lên máy chủ phải bị chặn
{
  const nd = await login("noidung@phongmarketing.local", "Marketing@2026");
  await nd.page.goto(BASE + "/quan-tri/nguoi-dung");
  const text = await nd.page.textContent("body");
  check(
    "Vai trò thường bị chặn ở trang quản lý người dùng",
    !nd.page.url().includes("/quan-tri/nguoi-dung") && text.includes("Chỉ trưởng phòng"),
  );
  if (approveForm) {
    const result = await nd.page.evaluate(async ({ action, data }) => {
      const fd = new FormData();
      for (const [k, v] of Object.entries(data)) fd.append(k, v);
      void action;
      const res = await fetch(location.origin + "/viec", {
        method: "POST",
        body: fd,
        redirect: "follow",
      });
      return { status: res.status, url: res.url, text: (await res.text()).slice(0, 4000) };
    }, approveForm);
    // Kiểm tra lại trạng thái việc bằng tài khoản trưởng phòng
    await tp.page.goto(BASE + "/viec?trangThai=duyet");
    const stillWaiting = (await tp.page.textContent("body")).includes("Chờ duyệt (2)");
    check(
      "Máy chủ chặn vai trò thường duyệt hoàn thành việc",
      stillWaiting,
      `(phản hồi ${result.status}, việc vẫn chờ duyệt: ${stillWaiting})`,
    );
  }
  // 4. Bài chưa soát đủ không có nút gửi duyệt
  await nd.page.goto(BASE + "/noi-dung?trangThai=lam");
  const first = await nd.page.locator('a[href^="/noi-dung/"]').first().getAttribute("href");
  if (first) {
    await nd.page.goto(BASE + first);
    const body = await nd.page.textContent("body");
    check(
      "Bài chưa soát đủ không hiện nút Gửi duyệt",
      body.includes("Chưa soát đủ") && !body.includes("Gửi duyệt\n") || body.includes("chưa có nút Gửi duyệt"),
    );
  }
  await nd.context.close();
}

// 5. Xuất Excel báo cáo kỳ tải được và đúng định dạng tệp nén của xlsx
{
  const res = await tp.context.request.get(
    BASE + "/api/bao-cao/excel?tuNgay=2026-12-01&denNgay=2026-12-31",
  );
  const body = await res.body();
  check(
    "Xuất Excel báo cáo kỳ",
    res.ok() && body.length > 5000 && body[0] === 0x50 && body[1] === 0x4b,
    `(${res.status()}, ${body.length} byte)`,
  );
}

// 6. Tìm kiếm chung trả kết quả
{
  const res = await tp.context.request.get(BASE + "/api/tim-kiem?q=" + encodeURIComponent("An Bình"));
  const data = await res.json();
  check("Tìm kiếm chung theo tiêu đề", Array.isArray(data) && data.length >= 2,
    `(${data.length} nhóm kết quả)`);
}

// 7. Chưa đăng nhập gọi API bị từ chối
{
  const context = await browser.newContext();
  const res = await context.request.get(BASE + "/api/bao-cao/excel?tuNgay=2026-12-01&denNgay=2026-12-31");
  check("Chưa đăng nhập không xuất được Excel", res.status() === 401, `(${res.status()})`);
  await context.close();
}

await tp.context.close();
await browser.close();
console.log(`\nKết quả kiểm thử thủ công: ${passed} đạt, ${failed} hỏng.`);
process.exit(failed ? 1 : 0);
