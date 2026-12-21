"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import fs from "node:fs";
import path from "node:path";
import {
  all, one, run, newId, nowIso, hashPassword, verifyPassword,
  logActivity, notify, notifyRole, notifyAll, catalog,
} from "./db";
import { getCurrentUser, createSession, destroySession, type CurrentUser } from "./auth";
import {
  can, ROLE_LABELS, PHASE_LABELS, TASK_STATUS_LABELS, CONTENT_STATUS_LABELS,
  PROPOSAL_STATUS_LABELS, validateTaskTransition, validateContentTransition,
  validateProposalTransition, validateDailyCumulative, parseCampaignCsv,
  parseMoneyInput, addDays, todayIso, slugify, proposalRefNo, BUDGET_LABELS,
} from "./domain";

// Mọi thao tác ghi đều kiểm tra đăng nhập và quyền ở phía máy chủ tại đây,
// không chỉ ẩn nút trên giao diện.

function str(fd: FormData, name: string): string {
  return String(fd.get(name) ?? "").trim();
}
function int(fd: FormData, name: string): number {
  const v = Number(String(fd.get(name) ?? "0").replace(/[.,\s]/g, ""));
  return Number.isFinite(v) ? Math.trunc(v) : 0;
}
function money(fd: FormData, name: string): number {
  return parseMoneyInput(str(fd, name)) ?? 0;
}
// Số tiền người dùng đã nhập mà không đọc được thì báo lỗi rõ ràng,
// không lặng lẽ lưu thành 0. Ô để trống vẫn tính là 0.
function moneyChecked(fd: FormData, name: string, back: string, label: string): number {
  const raw = str(fd, name);
  if (!raw) return 0;
  const value = parseMoneyInput(raw);
  if (value === null) {
    fail(back, `${label} chưa đọc được từ "${raw}". Hãy nhập như 50000000, 50 triệu, 5tr, 500k hoặc 1,5 tỷ.`);
  }
  return value;
}
function safeInternalPath(v: string, fallback: string): string {
  // Chỉ nhận đường dẫn nội bộ; "//ten-mien" hay "/\\ten-mien" là chuyển hướng ra ngoài.
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return fallback;
  return v;
}
function ve(fd: FormData, fallback = "/"): string {
  return safeInternalPath(str(fd, "_ve"), fallback);
}
const EXISTS_TABLES: Record<string, string> = {
  projects: "projects", users: "users", moodboards: "moodboards",
  partners: "partners", events: "events",
};
function exists(table: keyof typeof EXISTS_TABLES, id: string | null): boolean {
  if (!id) return false;
  return Boolean(one(`SELECT id FROM ${EXISTS_TABLES[table]} WHERE id = ?`, id));
}
function isRealDateInput(v: string): boolean {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return dt.getUTCFullYear() === +m[1] && dt.getUTCMonth() === +m[2] - 1 && dt.getUTCDate() === +m[3];
}
function httpsUrlOrEmpty(v: string): string | null {
  if (!v) return "";
  return v.startsWith("https://") ? v : null;
}
function withMsg(pathname: string, key: "thongbao" | "loi", msg: string): string {
  // Giữ neo #khối ở cuối để trang quay lại đúng vị trí vừa thao tác.
  const hashAt = pathname.indexOf("#");
  const base = hashAt >= 0 ? pathname.slice(0, hashAt) : pathname;
  const hash = hashAt >= 0 ? pathname.slice(hashAt) : "";
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}${key}=${encodeURIComponent(msg)}${hash}`;
}
function fail(pathname: string, msg: string): never {
  redirect(withMsg(pathname, "loi", msg));
}
function done(pathname: string, msg: string): never {
  revalidatePath("/", "layout");
  redirect(withMsg(pathname, "thongbao", msg));
}
async function requireActionUser(fd: FormData): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/dang-nhap");
  if (user.must_change_password) redirect("/doi-mat-khau");
  void fd;
  return user;
}
function guard(user: CurrentUser, action: string, pathname: string) {
  if (!can(user.role, action)) {
    fail(pathname, "Vai trò của bạn không có quyền thực hiện thao tác này.");
  }
}

// ---------- Đăng nhập, mật khẩu ----------
export async function dangNhap(fd: FormData) {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("matKhau") ?? "");
  const user = one<{ id: string; password_hash: string; is_active: number; must_change_password: number; full_name: string }>(
    "SELECT id, password_hash, is_active, must_change_password, full_name FROM users WHERE lower(email) = ?",
    email,
  );
  if (!user || !verifyPassword(password, user.password_hash)) {
    fail("/dang-nhap", "Email hoặc mật khẩu chưa đúng. Hãy kiểm tra lại.");
  }
  if (!user.is_active) {
    fail("/dang-nhap", "Tài khoản đã bị khóa. Hãy liên hệ trưởng phòng.");
  }
  await createSession(user.id);
  logActivity(user.id, "user", user.id, null, "login", `${user.full_name} đăng nhập hệ thống.`);
  if (user.must_change_password) redirect("/doi-mat-khau");
  redirect("/");
}

export async function dangXuat() {
  await destroySession();
  redirect("/dang-nhap");
}

export async function quenMatKhau(fd: FormData) {
  const email = str(fd, "email");
  if (!email.includes("@")) fail("/quen-mat-khau", "Hãy nhập địa chỉ thư điện tử hợp lệ.");
  // Bản local không gửi thư thật; thông báo trung tính, không lộ tài khoản có tồn tại hay không.
  done(
    "/quen-mat-khau",
    "Nếu thư điện tử này có tài khoản, hệ thống sẽ gửi liên kết đặt lại mật khẩu. Ở bản chạy trên máy cá nhân, hãy nhờ trưởng phòng đặt lại mật khẩu tạm trong trang Quản lý người dùng.",
  );
}

export async function doiMatKhau(fd: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/dang-nhap");
  const current = String(fd.get("matKhauHienTai") ?? "");
  const next = String(fd.get("matKhauMoi") ?? "");
  const again = String(fd.get("nhapLai") ?? "");
  const row = one<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", user.id);
  if (!row || !verifyPassword(current, row.password_hash)) {
    fail("/doi-mat-khau", "Mật khẩu hiện tại chưa đúng.");
  }
  if (next.length < 10) fail("/doi-mat-khau", "Mật khẩu mới cần tối thiểu 10 ký tự.");
  if (next !== again) fail("/doi-mat-khau", "Hai lần nhập mật khẩu mới chưa khớp.");
  run(
    "UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?",
    hashPassword(next), nowIso(), user.id,
  );
  // Thu hồi mọi phiên cũ rồi cấp phiên mới cho máy đang đổi mật khẩu.
  run("DELETE FROM sessions WHERE user_id = ?", user.id);
  await createSession(user.id);
  logActivity(user.id, "user", user.id, null, "change_password", `${user.full_name} đã đổi mật khẩu.`);
  done("/", "Đã đổi mật khẩu.");
}

// ---------- Quản lý người dùng (trưởng phòng) ----------
export async function themNguoiDung(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/quan-tri/nguoi-dung");
  guard(user, "quanTriNguoiDung", back);
  const name = str(fd, "hoTen");
  const email = str(fd, "email").toLowerCase();
  const role = str(fd, "vaiTro");
  const temp = str(fd, "matKhauTam") || "MatKhauTam@2026";
  if (!name || !email.includes("@") || !ROLE_LABELS[role]) {
    fail(back, "Hãy nhập đủ họ tên, thư điện tử và vai trò hợp lệ.");
  }
  if (temp.length < 10) fail(back, "Mật khẩu tạm cần tối thiểu 10 ký tự.");
  const exists = one("SELECT id FROM users WHERE lower(email) = ?", email);
  if (exists) fail(back, "Thư điện tử này đã có tài khoản.");
  const id = newId();
  run(
    `INSERT INTO users (id, full_name, email, password_hash, role, phone, is_active, must_change_password, created_at, updated_at)
     VALUES (?,?,?,?,?,?,1,1,?,?)`,
    id, name, email, hashPassword(temp), role, str(fd, "dienThoai"), nowIso(), nowIso(),
  );
  logActivity(user.id, "user", id, null, "create_user",
    `${user.full_name} tạo tài khoản ${name} (${ROLE_LABELS[role]}).`);
  done(back, `Đã tạo tài khoản cho ${name}. Mật khẩu tạm: ${temp} (người dùng phải đổi ở lần đăng nhập đầu).`);
}

function activeTruongPhongCount(): number {
  return one<{ c: number }>(
    "SELECT COUNT(*) AS c FROM users WHERE role = 'truongphong' AND is_active = 1",
  )?.c ?? 0;
}

export async function doiVaiTro(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/quan-tri/nguoi-dung");
  guard(user, "quanTriNguoiDung", back);
  const targetId = str(fd, "nguoiDungId");
  const role = str(fd, "vaiTro");
  if (!ROLE_LABELS[role]) fail(back, "Vai trò không hợp lệ.");
  const target = one<{ full_name: string; role: string }>(
    "SELECT full_name, role FROM users WHERE id = ?", targetId,
  );
  if (!target) fail(back, "Không tìm thấy người dùng.");
  if (target.role === "truongphong" && role !== "truongphong" && activeTruongPhongCount() <= 1) {
    fail(back, "Không thể hạ vai trò trưởng phòng cuối cùng đang hoạt động.");
  }
  run("UPDATE users SET role = ?, updated_at = ? WHERE id = ?", role, nowIso(), targetId);
  logActivity(user.id, "user", targetId, null, "change_role",
    `${user.full_name} đổi vai trò của ${target.full_name} thành ${ROLE_LABELS[role]}.`);
  done(back, `Đã đổi vai trò của ${target.full_name} thành ${ROLE_LABELS[role]}.`);
}

export async function khoaMoNguoiDung(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/quan-tri/nguoi-dung");
  guard(user, "quanTriNguoiDung", back);
  const targetId = str(fd, "nguoiDungId");
  const target = one<{ full_name: string; role: string; is_active: number }>(
    "SELECT full_name, role, is_active FROM users WHERE id = ?", targetId,
  );
  if (!target) fail(back, "Không tìm thấy người dùng.");
  const nextActive = target.is_active ? 0 : 1;
  if (!nextActive && target.role === "truongphong" && activeTruongPhongCount() <= 1) {
    fail(back, "Không thể khóa trưởng phòng cuối cùng đang hoạt động.");
  }
  run("UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?", nextActive, nowIso(), targetId);
  if (!nextActive) run("DELETE FROM sessions WHERE user_id = ?", targetId);
  logActivity(user.id, "user", targetId, null, nextActive ? "unlock_user" : "lock_user",
    `${user.full_name} ${nextActive ? "mở khóa" : "khóa"} tài khoản ${target.full_name}.`);
  done(back, nextActive ? `Đã mở khóa tài khoản ${target.full_name}.` : `Đã khóa tài khoản ${target.full_name}.`);
}

export async function datLaiMatKhauTam(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/quan-tri/nguoi-dung");
  guard(user, "quanTriNguoiDung", back);
  const targetId = str(fd, "nguoiDungId");
  const target = one<{ full_name: string }>("SELECT full_name FROM users WHERE id = ?", targetId);
  if (!target) fail(back, "Không tìm thấy người dùng.");
  const temp = "MatKhauTam@2026";
  run(
    "UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = ? WHERE id = ?",
    hashPassword(temp), nowIso(), targetId,
  );
  run("DELETE FROM sessions WHERE user_id = ?", targetId);
  logActivity(user.id, "user", targetId, null, "reset_password",
    `${user.full_name} đặt lại mật khẩu tạm cho ${target.full_name}.`);
  done(back, `Đã đặt lại mật khẩu tạm cho ${target.full_name}: ${temp}`);
}

// ---------- Dự án, ngân sách, chi phí, bộ công cụ ----------
export async function taoDuAn(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/du-an");
  guard(user, "taoDuAn", back);
  const name = str(fd, "ten");
  if (!name) fail(back, "Hãy nhập tên dự án.");
  if (one("SELECT id FROM projects WHERE name = ?", name)) fail(back, "Tên dự án đã tồn tại.");
  let slug = slugify(name);
  if (one("SELECT id FROM projects WHERE slug = ?", slug)) slug = `${slug}-${Date.now().toString(36)}`;
  const id = newId();
  const ts = nowIso();
  run(
    `INSERT INTO projects (id, name, slug, developer, location, description, phase, plan_state, launch_date, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, name, slug, str(fd, "chuDauTu"), str(fd, "diaDiem"), str(fd, "moTa"),
    PHASE_LABELS[str(fd, "giaiDoan")] ? str(fd, "giaiDoan") : "chuanbi", "soan", str(fd, "ngayMoBan") || null, user.id, ts, ts,
  );
  for (const grp of ["qc", "th", "sx", "sk", "bc"]) {
    run("INSERT INTO project_budgets (project_id, grp, planned) VALUES (?,?,0)", id, grp);
  }
  catalog("kit_template").forEach((item, i) => {
    run("INSERT INTO kit_items (id, project_id, label, sort) VALUES (?,?,?,?)",
      newId(), id, item.label, i);
  });
  logActivity(user.id, "project", id, id, "create_project", `${user.full_name} tạo dự án ${name}.`);
  done(`/du-an/${slug}`, `Đã tạo dự án ${name} với 5 nhóm ngân sách và bộ công cụ bán hàng mẫu.`);
}

export async function suaDuAn(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/du-an");
  guard(user, "taoDuAn", back);
  const id = str(fd, "duAnId");
  const project = one<{ name: string; phase: string; slug: string }>(
    "SELECT name, phase, slug FROM projects WHERE id = ?", id,
  );
  if (!project) fail(back, "Không tìm thấy dự án.");
  const phase = PHASE_LABELS[str(fd, "giaiDoan")] ? str(fd, "giaiDoan") : project.phase;
  run(
    `UPDATE projects SET developer = ?, location = ?, description = ?, phase = ?,
     launch_date = ?, archived = ?, updated_at = ? WHERE id = ?`,
    str(fd, "chuDauTu"), str(fd, "diaDiem"), str(fd, "moTa"), phase,
    str(fd, "ngayMoBan") || null, fd.get("luuTru") ? 1 : 0, nowIso(), id,
  );
  if (phase !== project.phase) {
    logActivity(user.id, "project", id, id, "change_phase",
      `${user.full_name} chuyển ${project.name} sang giai đoạn ${PHASE_LABELS[phase] ?? phase}.`);
    notifyAll(user.id, "project", `${project.name} chuyển sang ${PHASE_LABELS[phase] ?? phase}`,
      "", `/du-an/${project.slug}`, "project", id);
  } else {
    logActivity(user.id, "project", id, id, "update_project", `${user.full_name} sửa dự án ${project.name}.`);
  }
  done(back, "Đã lưu thông tin dự án.");
}

export async function luuNganSach(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/du-an");
  guard(user, "nganSach", back);
  const projectId = str(fd, "duAnId");
  if (!exists("projects", projectId)) fail(back, "Không tìm thấy dự án.");
  for (const grp of ["qc", "th", "sx", "sk", "bc"]) {
    const planned = moneyChecked(fd, `keHoach_${grp}`, back, `Ngân sách nhóm ${BUDGET_LABELS[grp] ?? grp}`);
    run(
      `INSERT INTO project_budgets (project_id, grp, planned) VALUES (?,?,?)
       ON CONFLICT(project_id, grp) DO UPDATE SET planned = excluded.planned`,
      projectId, grp, planned,
    );
  }
  logActivity(user.id, "project", projectId, projectId, "update_budget",
    `${user.full_name} cập nhật ngân sách kế hoạch của dự án.`);
  done(back, "Đã lưu ngân sách kế hoạch theo 5 nhóm.");
}

export async function themChiPhi(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/du-an");
  const grp = str(fd, "nhom");
  const eventId = str(fd, "suKienId") || null;
  if (grp === "qc") {
    fail(back, "Chi quảng cáo số lấy từ số liệu chiến dịch, không nhập tay ở đây.");
  }
  if (eventId && grp === "sk") guard(user, "chiPhiSuKien", back);
  else guard(user, "nganSach", back);
  if (!BUDGET_LABELS[grp]) fail(back, "Nhóm ngân sách không hợp lệ.");
  const amount = moneyChecked(fd, "soTien", back, "Số tiền chi phí");
  if (amount <= 0) fail(back, "Số tiền chi phí phải lớn hơn 0.");
  const projectId = str(fd, "duAnId");
  if (!exists("projects", projectId)) fail(back, "Không tìm thấy dự án.");
  const partnerId = str(fd, "doiTacId") || null;
  if (partnerId && !exists("partners", partnerId)) fail(back, "Không tìm thấy đối tác.");
  if (eventId) {
    const ev = one<{ project_id: string | null }>(
      "SELECT project_id FROM events WHERE id = ?", eventId);
    if (!ev) fail(back, "Không tìm thấy sự kiện.");
    if (ev.project_id && ev.project_id !== projectId) {
      fail(back, "Sự kiện không thuộc dự án đã chọn.");
    }
  }
  const spentOn = str(fd, "ngayChi") || todayIso();
  if (!isRealDateInput(spentOn)) fail(back, "Ngày chi không hợp lệ.");
  const id = newId();
  run(
    `INSERT INTO expenses (id, project_id, grp, amount, spent_on, description, partner_id, event_id, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    id, projectId, grp, amount, spentOn,
    str(fd, "moTa"), partnerId, eventId, user.id, nowIso(), nowIso(),
  );
  logActivity(user.id, "expense", id, projectId, "create_expense",
    `${user.full_name} thêm chi phí ${BUDGET_LABELS[grp] ?? grp}: ${str(fd, "moTa")}.`);
  done(back, "Đã thêm khoản chi phí.");
}

export async function xoaChiPhi(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/du-an");
  guard(user, "nganSach", back);
  run("DELETE FROM expenses WHERE id = ?", str(fd, "chiPhiId"));
  done(back, "Đã xóa khoản chi phí.");
}

export async function tichBoCongCu(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/du-an");
  guard(user, "boCongCu", back);
  const itemId = str(fd, "mucId");
  const item = one<{ done: number; label: string; project_id: string }>(
    "SELECT done, label, project_id FROM kit_items WHERE id = ?", itemId,
  );
  if (!item) fail(back, "Không tìm thấy mục bộ công cụ.");
  const next = item.done ? 0 : 1;
  run("UPDATE kit_items SET done = ?, done_by = ?, done_at = ?, note = ? WHERE id = ?",
    next, next ? user.id : null, next ? nowIso() : null, str(fd, "ghiChu"), itemId);
  logActivity(user.id, "project", item.project_id, item.project_id, "kit",
    `${user.full_name} ${next ? "đánh dấu xong" : "bỏ đánh dấu"} mục bộ công cụ: ${item.label}.`);
  done(back, next ? `Đã xong mục: ${item.label}.` : `Đã bỏ đánh dấu mục: ${item.label}.`);
}

export async function themMucBoCongCu(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/du-an");
  guard(user, "boCongCu", back);
  const label = str(fd, "tenMuc");
  if (!label) fail(back, "Hãy nhập tên mục.");
  if (!exists("projects", str(fd, "duAnId"))) fail(back, "Không tìm thấy dự án.");
  const maxSort = one<{ m: number }>(
    "SELECT COALESCE(MAX(sort),0) AS m FROM kit_items WHERE project_id = ?", str(fd, "duAnId"),
  )?.m ?? 0;
  run("INSERT INTO kit_items (id, project_id, label, sort) VALUES (?,?,?,?)",
    newId(), str(fd, "duAnId"), label, maxSort + 1);
  done(back, `Đã thêm mục bộ công cụ: ${label}.`);
}

export async function xoaMucBoCongCu(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/du-an");
  guard(user, "boCongCu", back);
  run("DELETE FROM kit_items WHERE id = ?", str(fd, "mucId"));
  done(back, "Đã xóa mục bộ công cụ.");
}

// ---------- Công việc ----------
export async function taoViec(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/viec");
  guard(user, "taoViec", back);
  const title = str(fd, "tieuDe");
  const role = str(fd, "vaiTroNhan");
  if (!title || !ROLE_LABELS[role]) fail(back, "Hãy nhập tiêu đề và vị trí nhận việc.");
  const assigneeId = str(fd, "nguoiNhan") || null;
  if (str(fd, "duAnId") && !exists("projects", str(fd, "duAnId"))) fail(back, "Không tìm thấy dự án.");
  if (assigneeId && !exists("users", assigneeId)) fail(back, "Không tìm thấy người nhận việc.");
  if (str(fd, "moodboardId") && !exists("moodboards", str(fd, "moodboardId"))) fail(back, "Không tìm thấy moodboard.");
  // Giao ngang cấp là đề xuất chờ trưởng phòng duyệt giao. Tự giao cho mình,
  // giao cho vị trí của mình chưa gắn người, trưởng phòng và tổng hợp giao
  // việc vận hành thì có hiệu lực ngay.
  const direct =
    user.role === "truongphong" ||
    user.role === "tonghop" ||
    assigneeId === user.id ||
    (!assigneeId && role === user.role);
  const status = direct ? "moi" : "de_xuat";
  const id = newId();
  const ts = nowIso();
  run(
    `INSERT INTO tasks (id, project_id, title, type_code, note, assignee_role, assignee_id, status, priority, due_date, moodboard_id, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, str(fd, "duAnId") || null, title, str(fd, "loaiViec") || "khac",
    str(fd, "yeuCau"), role, assigneeId, status, [1, 2, 3].includes(int(fd, "mucGap")) ? int(fd, "mucGap") : 2,
    str(fd, "han") || addDays(todayIso(), 3), str(fd, "moodboardId") || null, user.id, ts, ts,
  );
  logActivity(user.id, "task", id, str(fd, "duAnId") || null, "create_task",
    direct
      ? `${user.full_name} tạo việc: ${title}.`
      : `${user.full_name} đề xuất giao việc cho ${ROLE_LABELS[role]}: ${title}.`);
  if (!direct) {
    notifyRole("truongphong", user.id, "task",
      `Đề xuất giao việc chờ duyệt: ${title}`,
      `${user.full_name} đề xuất giao cho ${ROLE_LABELS[role]}.`,
      `/viec/${id}`, "task", id);
    done(back, `Đã gửi đề xuất giao việc: ${title}. Trưởng phòng duyệt giao thì việc mới có hiệu lực.`);
  }
  if (assigneeId) {
    notify(assigneeId, user.id, "task", `Bạn có việc mới: ${title}`, "", `/viec/${id}`, "task", id);
  } else {
    notifyRole(role, user.id, "task",
      `Có việc mới cho ${ROLE_LABELS[role]}: ${title}`, "", `/viec/${id}`, "task", id);
  }
  done(back, `Đã tạo việc: ${title}.`);
}

export async function nhanViec(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/viec");
  const task = one<{ title: string; assignee_role: string; assignee_id: string | null; created_by: string; project_id: string | null; status: string }>(
    "SELECT title, assignee_role, assignee_id, created_by, project_id, status FROM tasks WHERE id = ?",
    str(fd, "viecId"),
  );
  if (!task) fail(back, "Không tìm thấy công việc.");
  if (task.status === "de_xuat")
    fail(back, "Việc đang chờ trưởng phòng duyệt giao, chưa nhận được.");
  if (task.assignee_id) fail(back, "Việc này đã có người nhận.");
  if (user.role !== "truongphong" && user.role !== task.assignee_role) {
    fail(back, "Việc này giao cho vị trí khác, bạn không nhận được.");
  }
  run("UPDATE tasks SET assignee_id = ?, updated_at = ? WHERE id = ?",
    user.id, nowIso(), str(fd, "viecId"));
  logActivity(user.id, "task", str(fd, "viecId"), task.project_id, "claim_task",
    `${user.full_name} nhận việc: ${task.title}.`);
  notify(task.created_by, user.id, "task",
    `${user.full_name} đã nhận việc: ${task.title}`, "", `/viec/${str(fd, "viecId")}`, "task", str(fd, "viecId"));
  done(back, `Bạn đã nhận việc: ${task.title}.`);
}

export async function chuyenTrangThaiViec(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/viec");
  const taskId = str(fd, "viecId");
  const to = str(fd, "trangThaiMoi");
  const reason = str(fd, "lyDo");
  const task = one<{
    title: string; status: string; assignee_id: string | null;
    assignee_role: string; created_by: string; project_id: string | null;
  }>(
    "SELECT title, status, assignee_id, assignee_role, created_by, project_id FROM tasks WHERE id = ?",
    taskId,
  );
  if (!task) fail(back, "Không tìm thấy công việc.");
  const isAssignee =
    task.assignee_id === user.id ||
    (!task.assignee_id && task.assignee_role === user.role);
  const check = validateTaskTransition(
    task.status, to, user.role, isAssignee, task.created_by === user.id,
  );
  if (!check.ok) fail(back, check.message);
  if (user.role === "truongphong" && task.status === "duyet" && to === "dang" && !reason) {
    fail(back, "Trả lại việc bắt buộc ghi lý do.");
  }
  if (user.role === "truongphong" && task.status === "de_xuat" && to === "huy" && !reason) {
    fail(back, "Từ chối đề xuất giao việc bắt buộc ghi lý do.");
  }
  const ts = nowIso();
  const sets: string[] = ["status = ?", "updated_at = ?"];
  const params: unknown[] = [to, ts];
  if (to === "dang" && task.status === "moi") { sets.push("started_at = ?"); params.push(ts); }
  if (to === "duyet") { sets.push("submitted_at = ?"); params.push(ts); }
  if (to === "xong") {
    sets.push("approved_by = ?", "approved_at = ?", "completed_at = ?");
    params.push(user.id, ts, ts);
  }
  if (task.status === "xong" && to === "dang") { sets.push("completed_at = NULL"); }
  if (!task.assignee_id && isAssignee && user.role !== "truongphong" && to === "dang") {
    sets.push("assignee_id = ?"); params.push(user.id);
  }
  params.push(taskId);
  run(`UPDATE tasks SET ${sets.join(", ")} WHERE id = ?`, ...params);
  if (reason) {
    run("INSERT INTO comments (id, entity_type, entity_id, author_id, body, created_at) VALUES (?,?,?,?,?,?)",
      newId(), "task", taskId, user.id, `Lý do trả lại: ${reason}`, ts);
  }
  logActivity(user.id, "task", taskId, task.project_id, "task_status",
    `${user.full_name} chuyển việc "${task.title}" sang ${TASK_STATUS_LABELS[to] ?? to}.`);
  if (task.status === "de_xuat" && to === "moi") {
    notify(task.assignee_id, user.id, "task", `Bạn có việc mới: ${task.title}`, "", `/viec/${taskId}`, "task", taskId);
    if (!task.assignee_id) {
      notifyRole(task.assignee_role, user.id, "task",
        `Có việc mới cho ${ROLE_LABELS[task.assignee_role]}: ${task.title}`, "", `/viec/${taskId}`, "task", taskId);
    }
    notify(task.created_by, user.id, "task",
      `Đề xuất giao việc đã được duyệt: ${task.title}`, "", `/viec/${taskId}`, "task", taskId);
  } else if (task.status === "de_xuat" && to === "huy" && user.role === "truongphong") {
    notify(task.created_by, user.id, "task",
      `Đề xuất giao việc bị từ chối: ${task.title}`, reason, `/viec/${taskId}`, "task", taskId);
  } else if (to === "duyet") {
    notifyRole("truongphong", user.id, "task", `Việc chờ duyệt: ${task.title}`, "", `/viec/${taskId}`, "task", taskId);
  } else if (to === "xong") {
    notify(task.assignee_id, user.id, "task", `Việc đã được duyệt: ${task.title}`, "", `/viec/${taskId}`, "task", taskId);
    notify(task.created_by, user.id, "task", `Việc đã được duyệt: ${task.title}`, "", `/viec/${taskId}`, "task", taskId);
  } else if (task.status === "duyet" && to === "dang" && user.role === "truongphong") {
    notify(task.assignee_id, user.id, "task", `Việc được trả lại: ${task.title}`, reason, `/viec/${taskId}`, "task", taskId);
  }
  done(back, `Đã chuyển việc sang ${TASK_STATUS_LABELS[to] ?? to}.`);
}

export async function xoaViec(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/viec");
  guard(user, "duyetViec", back);
  run("DELETE FROM comments WHERE entity_type = 'task' AND entity_id = ?", str(fd, "viecId"));
  run("DELETE FROM tasks WHERE id = ?", str(fd, "viecId"));
  done(back, "Đã xóa công việc.");
}

export async function suaViec(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/viec");
  guard(user, "duyetViec", back);
  const taskId = str(fd, "viecId");
  const task = one<{ title: string; status: string; project_id: string | null }>(
    "SELECT title, status, project_id FROM tasks WHERE id = ?", taskId,
  );
  if (!task) fail(back, "Không tìm thấy công việc.");
  if (task.status === "xong" || task.status === "huy")
    fail(back, "Việc đã hoàn thành hoặc đã từ chối thì không sửa được.");
  const title = str(fd, "tieuDe") || task.title;
  const role = str(fd, "vaiTroNhan");
  if (!ROLE_LABELS[role]) fail(back, "Vị trí nhận việc không hợp lệ.");
  const assigneeId = str(fd, "nguoiNhan") || null;
  if (assigneeId && !exists("users", assigneeId)) fail(back, "Không tìm thấy người nhận việc.");
  run(
    `UPDATE tasks SET title = ?, note = ?, assignee_role = ?, assignee_id = ?,
     priority = ?, due_date = ?, updated_at = ? WHERE id = ?`,
    title, str(fd, "yeuCau"), role, assigneeId,
    [1, 2, 3].includes(int(fd, "mucGap")) ? int(fd, "mucGap") : 2,
    str(fd, "han") || null, nowIso(), taskId,
  );
  logActivity(user.id, "task", taskId, task.project_id, "update_task",
    `${user.full_name} sửa việc: ${title}.`);
  if (assigneeId) {
    notify(assigneeId, user.id, "task", `Việc được cập nhật: ${title}`, "", `/viec/${taskId}`, "task", taskId);
  }
  done(back, `Đã lưu việc: ${title}.`);
}

export async function binhLuan(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/");
  const body = str(fd, "noiDung");
  const entityType = str(fd, "loaiDoiTuong");
  const entityId = str(fd, "doiTuongId");
  if (!body) fail(back, "Hãy nhập nội dung bình luận.");
  if (body.length > 2000) fail(back, "Bình luận tối đa 2000 ký tự.");
  const COMMENT_TABLES: Record<string, string> = {
    task: "tasks", content: "content_items", event: "events",
  };
  const commentTable = COMMENT_TABLES[entityType];
  if (!commentTable || !one(`SELECT id FROM ${commentTable} WHERE id = ?`, entityId)) {
    fail(back, "Không tìm thấy nội dung cần bình luận.");
  }
  run("INSERT INTO comments (id, entity_type, entity_id, author_id, body, created_at) VALUES (?,?,?,?,?,?)",
    newId(), entityType, entityId, user.id, body, nowIso());
  logActivity(user.id, entityType, entityId, null, "comment",
    `${user.full_name} bình luận: ${body.slice(0, 80)}`);
  done(back, "Đã gửi bình luận.");
}

export async function apDungGoiViec(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/viec");
  guard(user, "taoTuGoiViec", back);
  const packId = str(fd, "goiId");
  const projectId = str(fd, "duAnId") || null;
  const anchor = str(fd, "ngayMoc");
  if (!isRealDateInput(anchor)) fail(back, "Hãy chọn ngày mốc hợp lệ.");
  if (projectId && !exists("projects", projectId)) fail(back, "Không tìm thấy dự án.");
  const pack = one<{ name: string }>("SELECT name FROM task_packs WHERE id = ?", packId);
  const items = all<{ title: string; type_code: string; assignee_role: string; offset_days: number; note: string }>(
    "SELECT title, type_code, assignee_role, offset_days, note FROM task_pack_items WHERE pack_id = ? ORDER BY sort",
    packId,
  );
  if (!pack || items.length === 0) fail(back, "Không tìm thấy gói việc mẫu.");
  const ts = nowIso();
  let created = 0;
  for (const item of items) {
    const id = newId();
    run(
      `INSERT INTO tasks (id, project_id, title, type_code, note, assignee_role, status, priority, due_date, pack_id, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,'moi',2,?,?,?,?,?)`,
      id, projectId, item.title, item.type_code, item.note, item.assignee_role,
      addDays(anchor, item.offset_days), packId, user.id, ts, ts,
    );
    notifyRole(item.assignee_role, user.id, "task",
      `Có việc mới cho ${ROLE_LABELS[item.assignee_role] ?? item.assignee_role}: ${item.title}`,
      "", `/viec/${id}`, "task", id);
    created++;
  }
  logActivity(user.id, "task", packId, projectId, "apply_pack",
    `${user.full_name} áp dụng gói "${pack.name}", tạo ${created} việc theo ngày mốc.`);
  done(back, `Đã tạo ${created} việc từ gói "${pack.name}".`);
}

// ---------- Lịch nội dung ----------
function refreshPolicy(contentId: string, userId: string): boolean {
  const total = catalog("policy_check").length;
  const codes = catalog("policy_check").map((c) => c.code);
  const checked = codes.length
    ? one<{ c: number }>(
        `SELECT COUNT(*) AS c FROM content_checks
         WHERE content_id = ? AND checked = 1 AND code IN (${codes.map(() => "?").join(",")})`,
        contentId, ...codes,
      )?.c ?? 0
    : 0;
  const ready = total > 0 && checked >= total;
  run(
    "UPDATE content_items SET policy_checked = ?, policy_checked_by = ?, policy_checked_at = ? WHERE id = ?",
    ready ? 1 : 0, ready ? userId : null, ready ? nowIso() : null, contentId,
  );
  return ready;
}

export async function taoBai(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/noi-dung");
  const title = str(fd, "tieuDe");
  if (!title) fail(back, "Hãy nhập tiêu đề bài.");
  if (str(fd, "duAnId") && !exists("projects", str(fd, "duAnId"))) fail(back, "Không tìm thấy dự án.");
  if (str(fd, "nguoiLam") && !exists("users", str(fd, "nguoiLam"))) fail(back, "Không tìm thấy người làm bài.");
  if (str(fd, "moodboardId") && !exists("moodboards", str(fd, "moodboardId"))) fail(back, "Không tìm thấy moodboard.");
  const ownerId = str(fd, "nguoiLam") || user.id;
  // Tạo bài cho người khác là đề xuất chờ trưởng phòng duyệt giao.
  const proposal = user.role !== "truongphong" && ownerId !== user.id;
  const id = newId();
  const ts = nowIso();
  run(
    `INSERT INTO content_items (id, project_id, title, kind_code, channel_code, publish_date, owner_role, owner_id, status, brief, body, moodboard_id, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, str(fd, "duAnId") || null, title, str(fd, "dangBai") || "baiviet",
    str(fd, "kenh") || "facebook", str(fd, "ngayDang") || addDays(todayIso(), 3),
    ROLE_LABELS[str(fd, "vaiTroLam")] ? str(fd, "vaiTroLam") : user.role, ownerId,
    proposal ? "de_xuat" : "y", str(fd, "yeuCau"), str(fd, "noiDungBai"),
    str(fd, "moodboardId") || null, user.id, ts, ts,
  );
  for (const item of catalog("policy_check")) {
    run("INSERT INTO content_checks (content_id, code) VALUES (?,?)", id, item.code);
  }
  logActivity(user.id, "content", id, str(fd, "duAnId") || null, "create_content",
    proposal
      ? `${user.full_name} đề xuất giao bài: ${title}.`
      : `${user.full_name} tạo bài: ${title}.`);
  if (proposal) {
    notifyRole("truongphong", user.id, "content",
      `Đề xuất giao bài chờ duyệt: ${title}`, "", `/noi-dung/${id}`, "content", id);
    done(`/noi-dung/${id}`, `Đã gửi đề xuất giao bài: ${title}. Trưởng phòng duyệt giao thì bài mới có hiệu lực.`);
  }
  done(`/noi-dung/${id}`, `Đã tạo bài: ${title}. Hãy soát quy định trước khi gửi duyệt.`);
}

export async function suaBai(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/noi-dung");
  const id = str(fd, "baiId");
  const item = one<{ owner_id: string; created_by: string; title: string; project_id: string | null }>(
    "SELECT owner_id, created_by, title, project_id FROM content_items WHERE id = ?", id,
  );
  if (!item) fail(back, "Không tìm thấy bài đăng.");
  if (user.role !== "truongphong" && item.owner_id !== user.id && item.created_by !== user.id) {
    fail(back, "Chỉ người làm bài, người tạo bài hoặc trưởng phòng mới sửa được bài này.");
  }
  const externalUrl = httpsUrlOrEmpty(str(fd, "lienKetBai"));
  if (externalUrl === null) fail(back, "Liên kết bài đã đăng phải bắt đầu bằng https://");
  run(
    `UPDATE content_items SET title = ?, kind_code = ?, channel_code = ?, publish_date = ?,
     brief = ?, body = ?, external_url = ?, updated_at = ? WHERE id = ?`,
    str(fd, "tieuDe") || item.title, str(fd, "dangBai"), str(fd, "kenh"),
    str(fd, "ngayDang") || null, str(fd, "yeuCau"), str(fd, "noiDungBai"),
    externalUrl, nowIso(), id,
  );
  logActivity(user.id, "content", id, item.project_id, "update_content",
    `${user.full_name} sửa bài: ${str(fd, "tieuDe") || item.title}.`);
  done(back, "Đã lưu bài đăng.");
}

export async function tichSoatQuyDinh(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/noi-dung");
  const contentId = str(fd, "baiId");
  const code = str(fd, "maMuc");
  const item = one<{ status: string; title: string; owner_id: string; created_by: string; project_id: string | null }>(
    "SELECT status, title, owner_id, created_by, project_id FROM content_items WHERE id = ?", contentId,
  );
  if (!item) fail(back, "Không tìm thấy bài đăng.");
  if (user.role !== "truongphong" && item.owner_id !== user.id && item.created_by !== user.id) {
    fail(back, "Chỉ người làm bài, người tạo bài hoặc trưởng phòng mới soát được bài này.");
  }
  if (!catalog("policy_check").some((c) => c.code === code)) {
    fail(back, "Mục soát quy định không hợp lệ.");
  }
  const row = one<{ checked: number }>(
    "SELECT checked FROM content_checks WHERE content_id = ? AND code = ?", contentId, code,
  );
  if (!row) {
    run("INSERT INTO content_checks (content_id, code, checked, checked_by, checked_at) VALUES (?,?,1,?,?)",
      contentId, code, user.id, nowIso());
  } else {
    const next = row.checked ? 0 : 1;
    run("UPDATE content_checks SET checked = ?, checked_by = ?, checked_at = ? WHERE content_id = ? AND code = ?",
      next, next ? user.id : null, next ? nowIso() : null, contentId, code);
  }
  const ready = refreshPolicy(contentId, user.id);
  let msg = ready ? "Đã soát đủ 5 mục quy định. Bài có thể gửi duyệt." : "Đã cập nhật danh sách soát quy định.";
  if (!ready && (item.status === "duyet" || item.status === "dang")) {
    run("UPDATE content_items SET status = 'lam', published_at = NULL, updated_at = ? WHERE id = ?",
      nowIso(), contentId);
    msg = "Bỏ tích soát quy định nên bài đã quay về Đang làm.";
    notify(item.owner_id, user.id, "content",
      `Bài quay về Đang làm do chưa soát đủ: ${item.title}`, "", `/noi-dung/${contentId}`, "content", contentId);
  }
  logActivity(user.id, "content", contentId, item.project_id, "policy_check",
    `${user.full_name} cập nhật soát quy định cho bài: ${item.title}.`);
  done(back, msg);
}

export async function chuyenTrangThaiBai(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/noi-dung");
  const id = str(fd, "baiId");
  const to = str(fd, "trangThaiMoi");
  const reason = str(fd, "lyDo");
  const item = one<{
    title: string; status: string; owner_id: string; created_by: string;
    policy_checked: number; project_id: string | null;
  }>(
    "SELECT title, status, owner_id, created_by, policy_checked, project_id FROM content_items WHERE id = ?",
    id,
  );
  if (!item) fail(back, "Không tìm thấy bài đăng.");
  const check = validateContentTransition(
    item.status, to, user.role, item.owner_id === user.id,
    Boolean(item.policy_checked), item.created_by === user.id,
  );
  if (!check.ok) fail(back, check.message);
  if (user.role === "truongphong" && item.status === "duyet" && to === "lam" && !reason) {
    fail(back, "Trả lại bài bắt buộc ghi lý do.");
  }
  if (user.role === "truongphong" && item.status === "de_xuat" && to === "huy" && !reason) {
    fail(back, "Từ chối đề xuất giao bài bắt buộc ghi lý do.");
  }
  const ts = nowIso();
  if (to === "dang") {
    const externalUrl = httpsUrlOrEmpty(str(fd, "lienKetBai"));
    if (externalUrl === null) fail(back, "Liên kết bài đã đăng phải bắt đầu bằng https://");
    run("UPDATE content_items SET status = 'dang', approved_by = ?, published_at = ?, external_url = ?, updated_at = ? WHERE id = ?",
      user.id, ts, externalUrl, ts, id);
  } else if (item.status === "dang" && to === "lam") {
    run("UPDATE content_items SET status = 'lam', published_at = NULL, updated_at = ? WHERE id = ?", ts, id);
  } else {
    run("UPDATE content_items SET status = ?, updated_at = ? WHERE id = ?", to, ts, id);
  }
  if (reason) {
    run("INSERT INTO comments (id, entity_type, entity_id, author_id, body, created_at) VALUES (?,?,?,?,?,?)",
      newId(), "content", id, user.id, `Lý do trả lại: ${reason}`, ts);
  }
  logActivity(user.id, "content", id, item.project_id, "content_status",
    `${user.full_name} chuyển bài "${item.title}" sang ${CONTENT_STATUS_LABELS[to] ?? to}.`);
  if (item.status === "de_xuat" && to === "y") {
    notify(item.owner_id, user.id, "content", `Bạn được giao bài: ${item.title}`, "", `/noi-dung/${id}`, "content", id);
    notify(item.created_by, user.id, "content",
      `Đề xuất giao bài đã được duyệt: ${item.title}`, "", `/noi-dung/${id}`, "content", id);
  } else if (item.status === "de_xuat" && to === "huy" && user.role === "truongphong") {
    notify(item.created_by, user.id, "content",
      `Đề xuất giao bài bị từ chối: ${item.title}`, reason, `/noi-dung/${id}`, "content", id);
  } else if (to === "duyet") {
    notifyRole("truongphong", user.id, "content", `Bài chờ duyệt: ${item.title}`, "", `/noi-dung/${id}`, "content", id);
  } else if (to === "dang") {
    notify(item.owner_id, user.id, "content", `Bài đã đăng: ${item.title}`, "", `/noi-dung/${id}`, "content", id);
  } else if (item.status === "duyet" && to === "lam" && user.role === "truongphong") {
    notify(item.owner_id, user.id, "content", `Bài được trả lại: ${item.title}`, reason, `/noi-dung/${id}`, "content", id);
  }
  done(back, `Đã chuyển bài sang ${CONTENT_STATUS_LABELS[to] ?? to}.`);
}

export async function nhanBanBai(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/noi-dung");
  const src = one<Record<string, unknown>>("SELECT * FROM content_items WHERE id = ?", str(fd, "baiId"));
  if (!src) fail(back, "Không tìm thấy bài đăng.");
  const id = newId();
  const ts = nowIso();
  run(
    `INSERT INTO content_items (id, project_id, title, kind_code, channel_code, publish_date, owner_role, owner_id, status, brief, body, moodboard_id, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, src.project_id, `${src.title} (bản sao)`, src.kind_code, src.channel_code,
    str(fd, "ngayDangMoi") || addDays(todayIso(), 7), user.role, user.id,
    "y", src.brief, src.body, src.moodboard_id, user.id, ts, ts,
  );
  for (const item of catalog("policy_check")) {
    run("INSERT INTO content_checks (content_id, code) VALUES (?,?)", id, item.code);
  }
  done(`/noi-dung/${id}`, "Đã nhân bản bài. Bản sao ở trạng thái Ý tưởng và chưa soát quy định.");
}

export async function taoYeuCauTuBai(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/noi-dung");
  const role = str(fd, "vaiTroNhan");
  if (role !== "thietke" && role !== "dungphim") fail(back, "Vị trí nhận yêu cầu không hợp lệ.");
  const item = one<{ title: string; project_id: string | null; brief: string; publish_date: string | null; moodboard_id: string | null }>(
    "SELECT title, project_id, brief, publish_date, moodboard_id FROM content_items WHERE id = ?",
    str(fd, "baiId"),
  );
  if (!item) fail(back, "Không tìm thấy bài đăng.");
  const taskId = newId();
  const due = item.publish_date ? addDays(item.publish_date, -3) : addDays(todayIso(), 3);
  const direct = user.role === "truongphong" || user.role === "tonghop";
  run(
    `INSERT INTO tasks (id, project_id, title, type_code, note, assignee_role, status, priority, due_date, moodboard_id, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,2,?,?,?,?,?)`,
    taskId, item.project_id,
    `${role === "thietke" ? "Thiết kế" : "Dựng phim"} cho bài: ${item.title}`,
    role === "thietke" ? "thietke" : "video", item.brief, role,
    direct ? "moi" : "de_xuat", due,
    item.moodboard_id, user.id, nowIso(), nowIso(),
  );
  run("UPDATE content_items SET task_id = ? WHERE id = ?", taskId, str(fd, "baiId"));
  if (direct) {
    notifyRole(role, user.id, "task",
      `Có việc mới cho ${ROLE_LABELS[role]}: ${item.title}`, "", `/viec/${taskId}`, "task", taskId);
    done(back, `Đã tạo yêu cầu ${ROLE_LABELS[role]} cho bài này, hạn trước ngày đăng 3 ngày.`);
  }
  notifyRole("truongphong", user.id, "task",
    `Đề xuất giao việc chờ duyệt: ${item.title}`,
    `${user.full_name} đề xuất giao cho ${ROLE_LABELS[role]}.`,
    `/viec/${taskId}`, "task", taskId);
  done(back, `Đã gửi đề xuất yêu cầu ${ROLE_LABELS[role]}. Trưởng phòng duyệt giao thì việc mới có hiệu lực.`);
}

// ---------- Chiến dịch và số liệu theo ngày ----------
export async function taoChienDich(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/chien-dich");
  guard(user, "taoChienDich", back);
  const name = str(fd, "ten");
  const projectId = str(fd, "duAnId");
  if (!name || !projectId) fail(back, "Hãy nhập tên chiến dịch và chọn dự án.");
  if (!exists("projects", projectId)) fail(back, "Không tìm thấy dự án.");
  if (str(fd, "nguoiPhuTrach") && !exists("users", str(fd, "nguoiPhuTrach"))) fail(back, "Không tìm thấy người phụ trách.");
  const start = str(fd, "ngayBatDau") || todayIso();
  const end = str(fd, "ngayKetThuc") || null;
  if (end && end < start) fail(back, "Ngày kết thúc không được trước ngày bắt đầu.");
  const id = newId();
  run(
    `INSERT INTO campaigns (id, project_id, name, channel_code, status, budget, start_date, end_date, owner_id, note, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, projectId, name, str(fd, "kenh") || "facebook", "chay",
    moneyChecked(fd, "nganSach", back, "Ngân sách chiến dịch"), start, end, str(fd, "nguoiPhuTrach") || user.id,
    str(fd, "ghiChu"), nowIso(), nowIso(),
  );
  logActivity(user.id, "campaign", id, projectId, "create_campaign",
    `${user.full_name} tạo chiến dịch: ${name}.`);
  done(`/chien-dich/${id}`, `Đã tạo chiến dịch: ${name}.`);
}

export async function doiTrangThaiChienDich(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/chien-dich");
  guard(user, "taoChienDich", back);
  const status = str(fd, "trangThaiMoi");
  if (!["chay", "tam", "xong"].includes(status)) fail(back, "Trạng thái chiến dịch không hợp lệ.");
  run("UPDATE campaigns SET status = ?, updated_at = ? WHERE id = ?",
    status, nowIso(), str(fd, "chienDichId"));
  done(back, "Đã đổi trạng thái chiến dịch.");
}

function checkDailyRules(
  campaign: { start_date: string | null; end_date: string | null; status: string },
  day: string,
  back: string,
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) fail(back, "Ngày số liệu không hợp lệ.");
  if (campaign.start_date && day < campaign.start_date) {
    fail(back, "Ngày số liệu không được trước ngày bắt đầu chiến dịch.");
  }
  if (day > addDays(todayIso(), 1)) {
    fail(back, "Ngày số liệu không được ở tương lai xa (tối đa ngày mai).");
  }
  if (campaign.status === "xong" && campaign.end_date && day > campaign.end_date) {
    fail(back, "Chiến dịch đã kết thúc không nhận số liệu sau ngày kết thúc.");
  }
}

export async function luuSoLieuNgay(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/chien-dich");
  guard(user, "nhapSoLieu", back);
  const campaignId = str(fd, "chienDichId");
  const campaign = one<{ name: string; project_id: string; start_date: string | null; end_date: string | null; status: string }>(
    "SELECT name, project_id, start_date, end_date, status FROM campaigns WHERE id = ?", campaignId,
  );
  if (!campaign) fail(back, "Không tìm thấy chiến dịch.");
  const day = str(fd, "ngay");
  checkDailyRules(campaign, day, back);
  const values = {
    spend: money(fd, "chiTieu"), impressions: int(fd, "hienThi"), clicks: int(fd, "nhap"),
    leads: int(fd, "khach"), visits: int(fd, "denXem"), deals: int(fd, "giaoDich"),
  };
  if (Object.values(values).some((v) => v < 0)) fail(back, "Số liệu không được âm.");
  const others = one<{ leads: number; visits: number; deals: number }>(
    `SELECT COALESCE(SUM(leads),0) leads, COALESCE(SUM(visits),0) visits, COALESCE(SUM(deals),0) deals
     FROM campaign_daily WHERE campaign_id = ? AND day <> ?`,
    campaignId, day,
  ) ?? { leads: 0, visits: 0, deals: 0 };
  const check = validateDailyCumulative(values, others);
  if (!check.ok) fail(back, check.message);
  run(
    `INSERT INTO campaign_daily (id, campaign_id, day, spend, impressions, clicks, leads, visits, deals, note, entered_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(campaign_id, day) DO UPDATE SET spend = excluded.spend,
       impressions = excluded.impressions, clicks = excluded.clicks, leads = excluded.leads,
       visits = excluded.visits, deals = excluded.deals, note = excluded.note,
       entered_by = excluded.entered_by`,
    newId(), campaignId, day, values.spend, values.impressions, values.clicks,
    values.leads, values.visits, values.deals, str(fd, "ghiChu"), user.id,
  );
  logActivity(user.id, "campaign", campaignId, campaign.project_id, "daily",
    `${user.full_name} nhập số liệu ngày ${day} cho chiến dịch ${campaign.name}.`);
  done(back, `Đã lưu số liệu ngày ${day.split("-").reverse().join("/")}.`);
}

export async function xoaSoLieuNgay(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/chien-dich");
  guard(user, "nhapSoLieu", back);
  run("DELETE FROM campaign_daily WHERE campaign_id = ? AND day = ?",
    str(fd, "chienDichId"), str(fd, "ngay"));
  done(back, "Đã xóa dòng số liệu của ngày đã chọn.");
}

export async function nhapCsvChienDich(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/chien-dich");
  guard(user, "nhapSoLieu", back);
  const campaignId = str(fd, "chienDichId");
  const campaign = one<{ name: string; project_id: string; start_date: string | null; end_date: string | null; status: string }>(
    "SELECT name, project_id, start_date, end_date, status FROM campaigns WHERE id = ?", campaignId,
  );
  if (!campaign) fail(back, "Không tìm thấy chiến dịch.");
  const text = str(fd, "noiDungCsv");
  if (text.length > 1_000_000) fail(back, "Tệp CSV quá lớn (tối đa khoảng 1 MB).");
  const { rows, errors } = parseCampaignCsv(text);
  if (rows.length > 1000) fail(back, "Tệp CSV tối đa 1000 dòng số liệu.");
  if (rows.length === 0) {
    fail(back, `Không có dòng hợp lệ để nhập. ${errors[0]?.message ?? ""}`);
  }
  for (const row of rows) checkDailyRules(campaign, row.day, back);
  // Kiểm tra lũy kế trên toàn bộ chiến dịch sau khi ghi đè các ngày trong tệp.
  const days = rows.map((r) => r.day);
  const placeholders = days.map(() => "?").join(",");
  const others = one<{ leads: number; visits: number; deals: number }>(
    `SELECT COALESCE(SUM(leads),0) leads, COALESCE(SUM(visits),0) visits, COALESCE(SUM(deals),0) deals
     FROM campaign_daily WHERE campaign_id = ? AND day NOT IN (${placeholders})`,
    campaignId, ...days,
  ) ?? { leads: 0, visits: 0, deals: 0 };
  const sum = rows.reduce(
    (a, r) => ({ leads: a.leads + r.leads, visits: a.visits + r.visits, deals: a.deals + r.deals }),
    { leads: 0, visits: 0, deals: 0 },
  );
  const check = validateDailyCumulative(sum, others);
  if (!check.ok) fail(back, `Chưa nhập dòng nào. ${check.message}`);
  for (const row of rows) {
    run(
      `INSERT INTO campaign_daily (id, campaign_id, day, spend, impressions, clicks, leads, visits, deals, entered_by)
       VALUES (?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(campaign_id, day) DO UPDATE SET spend = excluded.spend,
         impressions = excluded.impressions, clicks = excluded.clicks, leads = excluded.leads,
         visits = excluded.visits, deals = excluded.deals, entered_by = excluded.entered_by`,
      newId(), campaignId, row.day, row.spend, row.impressions, row.clicks,
      row.leads, row.visits, row.deals, user.id,
    );
  }
  logActivity(user.id, "campaign", campaignId, campaign.project_id, "import_csv",
    `${user.full_name} nhập ${rows.length} dòng số liệu từ tệp CSV cho chiến dịch ${campaign.name}.`);
  done(back, `Đã nhập ${rows.length} dòng hợp lệ từ tệp CSV${errors.length ? `, bỏ qua ${errors.length} dòng lỗi` : ""}.`);
}

// ---------- Sự kiện ----------
export async function taoSuKien(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/su-kien");
  guard(user, "suKien", back);
  const name = str(fd, "ten");
  if (!name) fail(back, "Hãy nhập tên sự kiện.");
  if (str(fd, "duAnId") && !exists("projects", str(fd, "duAnId"))) fail(back, "Không tìm thấy dự án.");
  if (str(fd, "nguoiPhuTrach") && !exists("users", str(fd, "nguoiPhuTrach"))) fail(back, "Không tìm thấy người phụ trách.");
  const id = newId();
  run(
    `INSERT INTO events (id, project_id, name, event_date, start_time, place, guests_expected, budget, status, owner_id, note, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, str(fd, "duAnId") || null, name, str(fd, "ngay") || addDays(todayIso(), 14),
    str(fd, "gio"), str(fd, "diaDiem"), int(fd, "khachDuKien"), moneyChecked(fd, "nganSach", back, "Ngân sách sự kiện"),
    "chuanbi", str(fd, "nguoiPhuTrach") || user.id, str(fd, "ghiChu"), nowIso(), nowIso(),
  );
  if (fd.get("danhSachMau")) {
    const sample = [
      "Chốt chương trình và địa điểm", "Chốt đối tác tổ chức",
      "Thiết kế nhận diện sự kiện", "Kịch bản chương trình",
      "Gửi lời mời khách", "Tổng duyệt trước sự kiện",
    ];
    sample.forEach((label, i) => {
      run("INSERT INTO event_checklist (id, event_id, label, assignee_role, sort) VALUES (?,?,?,?,?)",
        newId(), id, label, "sukien", i);
    });
  }
  logActivity(user.id, "event", id, str(fd, "duAnId") || null, "create_event",
    `${user.full_name} tạo sự kiện: ${name}.`);
  done(`/su-kien/${id}`, `Đã tạo sự kiện: ${name}.`);
}

export async function doiTrangThaiSuKien(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/su-kien");
  guard(user, "suKien", back);
  const id = str(fd, "suKienId");
  const status = str(fd, "trangThaiMoi");
  const reason = str(fd, "lyDo");
  const event = one<{ name: string; project_id: string | null; status: string }>(
    "SELECT name, project_id, status FROM events WHERE id = ?", id,
  );
  if (!event) fail(back, "Không tìm thấy sự kiện.");
  if (!["chuanbi", "dien", "xong", "huy"].includes(status)) fail(back, "Trạng thái sự kiện không hợp lệ.");
  const allowed: Record<string, string[]> = {
    chuanbi: ["dien", "xong", "huy"],
    dien: ["xong", "huy"],
    xong: [],
    huy: [],
  };
  if (!(allowed[event.status] ?? []).includes(status)) {
    fail(back, "Bước chuyển trạng thái sự kiện này không hợp lệ.");
  }
  if (status === "huy" && !reason) fail(back, "Hủy sự kiện bắt buộc nhập lý do.");
  // Chỉ cập nhật khách thực tế và ghi chú khi biểu mẫu có gửi hai trường này,
  // tránh xóa mất ghi chú đã nhập ở các bước chuyển khác.
  const sets = ["status = ?", "updated_at = ?"];
  const params: unknown[] = [status, nowIso()];
  if (status === "huy") { sets.push("cancel_reason = ?"); params.push(reason); }
  if (fd.get("khachThucTe") !== null) {
    sets.push("guests_actual = ?");
    params.push(str(fd, "khachThucTe") ? int(fd, "khachThucTe") : null);
  }
  if (fd.get("ghiChuTongKet") !== null) {
    sets.push("note = ?");
    params.push(str(fd, "ghiChuTongKet"));
  }
  params.push(id);
  run(`UPDATE events SET ${sets.join(", ")} WHERE id = ?`, ...params);
  if (status === "huy") {
    run("INSERT INTO comments (id, entity_type, entity_id, author_id, body, created_at) VALUES (?,?,?,?,?,?)",
      newId(), "event", id, user.id, `Lý do hủy: ${reason}`, nowIso());
    notifyAll(user.id, "event", `Sự kiện bị hủy: ${event.name}`, reason, `/su-kien/${id}`, "event", id);
  }
  logActivity(user.id, "event", id, event.project_id, "event_status",
    `${user.full_name} chuyển sự kiện "${event.name}" sang trạng thái mới.`);
  done(back, status === "huy" ? "Đã hủy sự kiện và thông báo cho cả phòng." : "Đã cập nhật sự kiện.");
}

export async function themMucChuanBi(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/su-kien");
  guard(user, "suKien", back);
  const label = str(fd, "tenMuc");
  if (!label) fail(back, "Hãy nhập tên mục chuẩn bị.");
  if (!exists("events", str(fd, "suKienId"))) fail(back, "Không tìm thấy sự kiện.");
  const maxSort = one<{ m: number }>(
    "SELECT COALESCE(MAX(sort),0) AS m FROM event_checklist WHERE event_id = ?", str(fd, "suKienId"),
  )?.m ?? 0;
  run(
    "INSERT INTO event_checklist (id, event_id, label, assignee_role, due_date, sort) VALUES (?,?,?,?,?,?)",
    newId(), str(fd, "suKienId"), label, str(fd, "vaiTro") || "sukien",
    str(fd, "han") || null, maxSort + 1,
  );
  notifyRole(str(fd, "vaiTro") || "sukien", user.id, "event",
    `Mục chuẩn bị mới: ${label}`, "", `/su-kien/${str(fd, "suKienId")}`, "event", str(fd, "suKienId"));
  done(back, `Đã thêm mục chuẩn bị: ${label}.`);
}

export async function tichMucChuanBi(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/su-kien");
  guard(user, "suKien", back);
  const item = one<{ done: number; label: string }>(
    "SELECT done, label FROM event_checklist WHERE id = ?", str(fd, "mucId"),
  );
  if (!item) fail(back, "Không tìm thấy mục chuẩn bị.");
  const next = item.done ? 0 : 1;
  run("UPDATE event_checklist SET done = ?, done_by = ?, done_at = ? WHERE id = ?",
    next, next ? user.id : null, next ? nowIso() : null, str(fd, "mucId"));
  done(back, next ? `Đã xong mục: ${item.label}.` : `Đã bỏ đánh dấu mục: ${item.label}.`);
}

export async function xoaMucChuanBi(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/su-kien");
  guard(user, "suKien", back);
  run("DELETE FROM event_checklist WHERE id = ?", str(fd, "mucId"));
  done(back, "Đã xóa mục chuẩn bị.");
}

// ---------- Đối tác ----------
export async function taoDoiTac(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/doi-tac");
  guard(user, "doiTac", back);
  const name = str(fd, "ten");
  if (!name) fail(back, "Hãy nhập tên đối tác.");
  const id = newId();
  run(
    `INSERT INTO partners (id, name, kind_code, contact_name, phone, email, note, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    id, name, str(fd, "loai") || "nhathau", str(fd, "nguoiLienHe"),
    str(fd, "dienThoai"), str(fd, "email"), str(fd, "ghiChu"), nowIso(), nowIso(),
  );
  logActivity(user.id, "partner", id, null, "create_partner",
    `${user.full_name} thêm đối tác: ${name}.`);
  done(`/doi-tac/${id}`, `Đã thêm đối tác: ${name}.`);
}

export async function suaDoiTac(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/doi-tac");
  guard(user, "doiTac", back);
  run(
    `UPDATE partners SET name = ?, kind_code = ?, contact_name = ?, phone = ?, email = ?,
     note = ?, active = ?, updated_at = ? WHERE id = ?`,
    str(fd, "ten"), str(fd, "loai"), str(fd, "nguoiLienHe"), str(fd, "dienThoai"),
    str(fd, "email"), str(fd, "ghiChu"), fd.get("ngungHoatDong") ? 0 : 1,
    nowIso(), str(fd, "doiTacId"),
  );
  done(back, "Đã lưu thông tin đối tác.");
}

export async function ganDoiTacVaoDuAn(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/doi-tac");
  guard(user, "doiTac", back);
  const projectId = str(fd, "duAnId");
  const partnerId = str(fd, "doiTacId");
  if (!projectId || !partnerId) fail(back, "Hãy chọn dự án và đối tác.");
  if (!exists("projects", projectId)) fail(back, "Không tìm thấy dự án.");
  if (!exists("partners", partnerId)) fail(back, "Không tìm thấy đối tác.");
  run(
    `INSERT INTO project_partners (id, project_id, partner_id, job, status, quote_amount)
     VALUES (?,?,?,?,?,?)
     ON CONFLICT(project_id, partner_id, job) DO UPDATE SET status = excluded.status,
       quote_amount = excluded.quote_amount`,
    newId(), projectId, partnerId, str(fd, "congViec"),
    ["dang", "cho", "xong"].includes(str(fd, "trangThai")) ? str(fd, "trangThai") : "dang", moneyChecked(fd, "giaBao", back, "Giá báo"),
  );
  logActivity(user.id, "partner", partnerId, projectId, "assign_partner",
    `${user.full_name} gắn đối tác vào dự án: ${str(fd, "congViec")}.`);
  done(back, "Đã gắn đối tác vào dự án.");
}

export async function xoaGanDoiTac(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/doi-tac");
  guard(user, "doiTac", back);
  run("DELETE FROM project_partners WHERE id = ?", str(fd, "ganId"));
  done(back, "Đã gỡ đối tác khỏi dự án.");
}

// ---------- Tờ trình ----------
export async function taoToTrinh(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/to-trinh");
  const title = str(fd, "tieuDe");
  if (!title) fail(back, "Hãy nhập tiêu đề tờ trình.");
  if (str(fd, "duAnId") && !exists("projects", str(fd, "duAnId"))) fail(back, "Không tìm thấy dự án.");
  const year = Number(todayIso().slice(0, 4));
  let seq = (one<{ c: number }>(
    "SELECT COUNT(*) AS c FROM proposals WHERE ref_no LIKE ?", `TT-${year}-%`,
  )?.c ?? 0) + 1;
  let refNo = proposalRefNo(year, seq);
  while (one("SELECT id FROM proposals WHERE ref_no = ?", refNo)) {
    seq++;
    refNo = proposalRefNo(year, seq);
  }
  const id = newId();
  run(
    `INSERT INTO proposals (id, project_id, kind_code, ref_no, title, summary, body, amount, status, author_id, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, str(fd, "duAnId") || null, str(fd, "loai") || "khac", refNo, title,
    str(fd, "tomTat"), str(fd, "noiDung"), moneyChecked(fd, "soTien", back, "Số tiền đề xuất"), "soan",
    user.id, nowIso(), nowIso(),
  );
  logActivity(user.id, "proposal", id, str(fd, "duAnId") || null, "create_proposal",
    `${user.full_name} soạn tờ trình ${refNo}: ${title}.`);
  done(`/to-trinh/${id}`, `Đã tạo tờ trình ${refNo}.`);
}

export async function suaToTrinh(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/to-trinh");
  const id = str(fd, "toTrinhId");
  const item = one<{ author_id: string; status: string; ref_no: string; project_id: string | null }>(
    "SELECT author_id, status, ref_no, project_id FROM proposals WHERE id = ?", id,
  );
  if (!item) fail(back, "Không tìm thấy tờ trình.");
  if (user.role !== "truongphong" && item.author_id !== user.id) {
    fail(back, "Chỉ người soạn hoặc trưởng phòng mới sửa được tờ trình này.");
  }
  if (item.status === "da_duyet" || item.status === "da_trinh") {
    fail(back, "Tờ trình đã trình lên hoặc đã duyệt là văn bản chốt, không sửa được. Muốn đổi hãy soạn tờ trình mới.");
  }
  if (user.role !== "truongphong" && item.status !== "soan" && item.status !== "khong_duyet") {
    fail(back, "Tờ trình đang chờ trưởng phòng nên không sửa được. Hãy rút lại để sửa hoặc chờ kết quả.");
  }
  if (str(fd, "duAnId") && !exists("projects", str(fd, "duAnId"))) fail(back, "Không tìm thấy dự án.");
  run(
    `UPDATE proposals SET project_id = ?, kind_code = ?, title = ?, summary = ?, body = ?,
     amount = ?, updated_at = ? WHERE id = ?`,
    str(fd, "duAnId") || null, str(fd, "loai"), str(fd, "tieuDe"),
    str(fd, "tomTat"), str(fd, "noiDung"), moneyChecked(fd, "soTien", back, "Số tiền đề xuất"), nowIso(), id,
  );
  logActivity(user.id, "proposal", id, item.project_id, "update_proposal",
    `${user.full_name} sửa tờ trình ${item.ref_no}.`);
  done(back, "Đã lưu tờ trình.");
}

export async function chuyenTrangThaiToTrinh(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/to-trinh");
  const id = str(fd, "toTrinhId");
  const to = str(fd, "trangThaiMoi");
  const note = str(fd, "ghiChuKetQua");
  const item = one<{
    ref_no: string; title: string; status: string; author_id: string;
    kind_code: string; project_id: string | null; summary: string; amount: number;
  }>(
    "SELECT ref_no, title, status, author_id, kind_code, project_id, summary, amount FROM proposals WHERE id = ?",
    id,
  );
  if (!item) fail(back, "Không tìm thấy tờ trình.");
  const check = validateProposalTransition(item.status, to, user.role, item.author_id === user.id, note);
  if (!check.ok) fail(back, check.message);
  if ((to === "cho_truong_phong" || (item.status === "soan" && to === "da_trinh")) &&
      (!item.summary || item.amount <= 0)) {
    fail(back, "Gửi tờ trình cần có tóm tắt và số tiền đề xuất lớn hơn 0.");
  }
  const ts = nowIso();
  const sets = ["status = ?", "updated_at = ?"];
  const params: unknown[] = [to, ts];
  if (to === "cho_truong_phong") { sets.push("submitted_at = ?"); params.push(ts); }
  if (to === "da_trinh") { sets.push("sent_up_at = ?"); params.push(ts); }
  if (to === "da_duyet" || to === "khong_duyet") {
    sets.push("decided_at = ?", "decision_note = ?"); params.push(ts, note);
  }
  if (item.status === "khong_duyet" && to === "soan") { sets.push("decided_at = NULL"); }
  params.push(id);
  run(`UPDATE proposals SET ${sets.join(", ")} WHERE id = ?`, ...params);
  // Đồng bộ trạng thái kế hoạch của dự án với tờ trình loại Kế hoạch.
  if (item.kind_code === "kehoach" && item.project_id) {
    const plan =
      to === "da_duyet" ? "da_duyet" :
      to === "khong_duyet" || to === "soan" ? "soan" : "cho_duyet";
    run("UPDATE projects SET plan_state = ?, updated_at = ? WHERE id = ?", plan, ts, item.project_id);
  }
  logActivity(user.id, "proposal", id, item.project_id, "proposal_status",
    `${user.full_name} chuyển tờ trình ${item.ref_no} sang ${PROPOSAL_STATUS_LABELS[to] ?? to}.`);
  if (to === "cho_truong_phong") {
    notifyRole("truongphong", user.id, "proposal",
      `Tờ trình chờ: ${item.ref_no}`, item.title, `/to-trinh/${id}`, "proposal", id);
  } else if (to === "da_trinh" && item.author_id !== user.id) {
    notify(item.author_id, user.id, "proposal",
      `Tờ trình ${item.ref_no} đã trình lên cấp trên`, item.title, `/to-trinh/${id}`, "proposal", id);
  } else if (item.status === "cho_truong_phong" && to === "soan" && user.role === "truongphong") {
    notify(item.author_id, user.id, "proposal",
      `Tờ trình ${item.ref_no} được trả lại để soạn tiếp`, item.title, `/to-trinh/${id}`, "proposal", id);
  } else if (to === "da_duyet" || to === "khong_duyet") {
    notify(item.author_id, user.id, "proposal",
      `Tờ trình ${item.ref_no} ${to === "da_duyet" ? "được duyệt" : "không duyệt"}`,
      note, `/to-trinh/${id}`, "proposal", id);
  }
  done(back, `Tờ trình ${item.ref_no} đã chuyển sang ${PROPOSAL_STATUS_LABELS[to] ?? to}.`);
}

// ---------- Moodboard (bảng cảm hứng) ----------
export async function taoBangCamHung(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/moodboard");
  const title = str(fd, "tieuDe");
  if (!title) fail(back, "Hãy nhập tên bảng cảm hứng.");
  if (str(fd, "duAnId") && !exists("projects", str(fd, "duAnId"))) fail(back, "Không tìm thấy dự án.");
  const id = newId();
  run(
    `INSERT INTO moodboards (id, project_id, title, description, owner_id, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?)`,
    id, str(fd, "duAnId") || null, title, str(fd, "moTa"), user.id, nowIso(), nowIso(),
  );
  logActivity(user.id, "moodboard", id, str(fd, "duAnId") || null, "create_board",
    `${user.full_name} tạo bảng cảm hứng: ${title}.`);
  done(`/moodboard/${id}`, `Đã tạo bảng cảm hứng: ${title}.`);
}

function boardGuard(user: CurrentUser, boardId: string, back: string) {
  const board = one<{ owner_id: string; title: string; project_id: string | null }>(
    "SELECT owner_id, title, project_id FROM moodboards WHERE id = ?", boardId,
  );
  if (!board) fail(back, "Không tìm thấy bảng cảm hứng.");
  if (user.role !== "truongphong" && board.owner_id !== user.id) {
    fail(back, "Chỉ chủ bảng và trưởng phòng mới sửa được bảng cảm hứng này.");
  }
  return board;
}

export async function themMucBangCamHung(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/moodboard");
  const boardId = str(fd, "bangId");
  const board = boardGuard(user, boardId, back);
  const type = str(fd, "loaiMuc");
  let storagePath = "";
  let colorHex = "";
  let text = "";
  let url = "";
  if (type === "color") {
    colorHex = str(fd, "maMau");
    if (!/^#[0-9a-fA-F]{6}$/.test(colorHex)) fail(back, "Mã màu cần dạng #RRGGBB, ví dụ #0B6E6E.");
  } else if (type === "note") {
    text = str(fd, "ghiChu");
    if (!text) fail(back, "Hãy nhập nội dung ghi chú.");
    if (text.length > 500) fail(back, "Ghi chú tối đa 500 ký tự.");
  } else if (type === "link") {
    url = str(fd, "lienKet");
    if (!url.startsWith("https://")) fail(back, "Liên kết phải bắt đầu bằng https://");
  } else if (type === "image") {
    const sample = str(fd, "anhMau");
    const file = fd.get("tepAnh");
    if (sample) {
      if (!/^\/mau\/mau-[123]\.svg$/.test(sample)) fail(back, "Ảnh mẫu không hợp lệ.");
      storagePath = sample;
    } else if (file instanceof File && file.size > 0) {
      if (file.size > 10 * 1024 * 1024) fail(back, "Ảnh tối đa 10 MB.");
      const ext = path.extname(file.name).toLowerCase();
      if (![".jpg", ".jpeg", ".png", ".webp", ".svg"].includes(ext)) {
        fail(back, "Chỉ nhận ảnh jpg, png, webp hoặc svg.");
      }
      const name = `${newId()}${ext}`;
      const dir = path.join(process.cwd(), "data", "uploads");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
      storagePath = `/api/tai-len/${name}`;
    } else {
      fail(back, "Hãy chọn ảnh mẫu hoặc tải ảnh lên.");
    }
  } else {
    fail(back, "Loại mục không hợp lệ.");
  }
  const maxSort = one<{ m: number }>(
    "SELECT COALESCE(MAX(sort),0) AS m FROM moodboard_items WHERE board_id = ?", boardId,
  )?.m ?? 0;
  run(
    `INSERT INTO moodboard_items (id, board_id, type, storage_path, color_hex, text, url, caption, tags, size, sort, created_by, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    newId(), boardId, type, storagePath, colorHex, text, url,
    str(fd, "chuThich"), str(fd, "nhan"), ["s", "m", "l"].includes(str(fd, "kichThuoc")) ? str(fd, "kichThuoc") : "m",
    maxSort + 1, user.id, nowIso(),
  );
  run("UPDATE moodboards SET updated_at = ? WHERE id = ?", nowIso(), boardId);
  logActivity(user.id, "moodboard", boardId, board.project_id, "board_item",
    `${user.full_name} thêm mục vào bảng cảm hứng ${board.title}.`);
  done(back, "Đã thêm mục vào bảng cảm hứng.");
}

export async function xoaMucBangCamHung(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/moodboard");
  const item = one<{ board_id: string; storage_path: string }>(
    "SELECT board_id, storage_path FROM moodboard_items WHERE id = ?", str(fd, "mucId"),
  );
  if (!item) fail(back, "Không tìm thấy mục.");
  boardGuard(user, item.board_id, back);
  if (item.storage_path.startsWith("/api/tai-len/")) {
    const filePath = path.join(process.cwd(), "data", "uploads", path.basename(item.storage_path));
    try { fs.unlinkSync(filePath); } catch { /* tệp có thể đã bị xóa */ }
  }
  run("DELETE FROM moodboard_items WHERE id = ?", str(fd, "mucId"));
  done(back, "Đã xóa mục khỏi bảng cảm hứng.");
}

export async function luuTruBangCamHung(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/moodboard");
  const boardId = str(fd, "bangId");
  boardGuard(user, boardId, back);
  const board = one<{ archived: number }>("SELECT archived FROM moodboards WHERE id = ?", boardId);
  run("UPDATE moodboards SET archived = ?, updated_at = ? WHERE id = ?",
    board?.archived ? 0 : 1, nowIso(), boardId);
  done(back, board?.archived ? "Đã bỏ lưu trữ bảng cảm hứng." : "Đã lưu trữ bảng cảm hứng.");
}

// ---------- Thông báo ----------
export async function danhDauDaDoc(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/thong-bao");
  run("UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?",
    nowIso(), str(fd, "thongBaoId"), user.id);
  const link = safeInternalPath(str(fd, "lienKet"), "");
  if (link) redirect(link);
  done(back, "Đã đánh dấu đã đọc.");
}

export async function danhDauTatCaDaDoc(fd: FormData) {
  const user = await requireActionUser(fd);
  const back = ve(fd, "/thong-bao");
  run("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL",
    nowIso(), user.id);
  done(back, "Đã đánh dấu tất cả thông báo là đã đọc.");
}
