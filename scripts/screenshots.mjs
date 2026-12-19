// Chụp màn hình thật của chương trình đang chạy để đưa vào báo cáo đồ án.
// Cách dùng: chạy chương trình trước (pnpm build && pnpm start), rồi `pnpm screenshots`.
// Biến môi trường tùy chọn: APP_URL (mặc định http://localhost:3000),
// CHROMIUM_PATH (đường dẫn Chromium; để trống thì Playwright tự tìm).
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const OUT = path.join(process.cwd(), "screenshots");
fs.mkdirSync(OUT, { recursive: true });

function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cache = path.join(os.homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(cache)) {
    for (const dir of fs.readdirSync(cache).sort().reverse()) {
      for (const rel of [
        "chrome-linux64/chrome",
        "chrome-linux/chrome",
        "chrome-headless-shell-linux64/chrome-headless-shell",
      ]) {
        const candidate = path.join(cache, dir, rel);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return undefined;
}

const browser = await chromium.launch({
  executablePath: findChromium(),
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.setDefaultTimeout(20000);

async function shot(name) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT, name), fullPage: true });
  console.log("Đã chụp", name, "-", page.url());
}
async function go(url) {
  await page.goto(BASE + url, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
}

// 1. Đăng nhập
await go("/dang-nhap");
await shot("01-dang-nhap.png");
await page.fill("#email", "truongphong@phongmarketing.local");
await page.fill("#matKhau", "Marketing@2026");
await page.click('button[type="submit"]');
await page.waitForURL(BASE + "/");

// 2. Tổng quan trưởng phòng
await shot("02-tong-quan-truong-phong.png");

// 3. Danh sách dự án
await go("/du-an");
await shot("03-danh-sach-du-an.png");

// 4. Chi tiết dự án, thẻ ngân sách
await go("/du-an/khu-can-ho-an-binh?the=ngan-sach");
await shot("04-chi-tiet-du-an-ngan-sach.png");

// 5. Bảng việc
await go("/viec");
await shot("05-bang-cong-viec.png");

// 6. Chi tiết việc và bình luận (việc đầu tiên trên bảng)
const firstTask = await page.locator('a[href^="/viec/"]').first().getAttribute("href");
if (firstTask) {
  await go(firstTask);
  await shot("06-chi-tiet-viec-binh-luan.png");
}

// 7. Lịch nội dung
await go("/noi-dung");
await shot("07-lich-noi-dung.png");

// 8. Chi tiết bài và danh sách soát quy định
const firstContent = await page.locator('a[href^="/noi-dung/"]').first().getAttribute("href");
if (firstContent) {
  await go(firstContent);
  await shot("08-chi-tiet-bai-soat-quy-dinh.png");
}

// 9. Chi tiết chiến dịch và lưới số liệu
await go("/chien-dich");
const firstCampaign = await page.locator('a[href^="/chien-dich/"]').first().getAttribute("href");
if (firstCampaign) {
  await go(firstCampaign);
  await shot("09-chi-tiet-chien-dich-so-lieu.png");
}

// 10. Sự kiện
await go("/su-kien");
const firstEvent = await page.locator('a[href^="/su-kien/"]').first().getAttribute("href");
if (firstEvent) {
  await go(firstEvent);
  await shot("10-chi-tiet-su-kien.png");
}

// 11. Tờ trình
await go("/to-trinh");
await shot("11-danh-sach-to-trinh.png");

// 12. Moodboard
await go("/moodboard");
const firstBoard = await page.locator('a[href^="/moodboard/"]').first().getAttribute("href");
if (firstBoard) {
  await go(firstBoard);
  await shot("12-moodboard-bang-cam-hung.png");
}

// 13. Báo cáo kỳ
await go("/bao-cao");
await shot("13-bao-cao-ky.png");

// 14. Quản lý người dùng
await go("/quan-tri/nguoi-dung");
await shot("14-quan-ly-nguoi-dung.png");

// 15. Thông báo
await go("/thong-bao");
await shot("15-thong-bao.png");

// 16. Nhật ký hoạt động
await go("/quan-tri/nhat-ky");
await shot("16-nhat-ky-hoat-dong.png");

await browser.close();
console.log("Xong. Ảnh nằm trong thư mục screenshots/");
