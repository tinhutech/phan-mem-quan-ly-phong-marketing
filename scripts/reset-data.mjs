// Xóa dữ liệu local để lần chạy sau chương trình tự tạo lại dữ liệu mẫu.
// Cách dùng: dừng chương trình trước, rồi chạy `pnpm reset`.
import fs from "node:fs";
import path from "node:path";

const dataDir = path.join(process.cwd(), "data");
for (const name of [
  "phong-marketing.db",
  "phong-marketing.db-shm",
  "phong-marketing.db-wal",
]) {
  const file = path.join(dataDir, name);
  if (fs.existsSync(file)) {
    fs.unlinkSync(file);
    console.log("Đã xóa", name);
  }
}
const uploads = path.join(dataDir, "uploads");
if (fs.existsSync(uploads)) {
  for (const name of fs.readdirSync(uploads)) {
    if (name !== ".gitkeep") fs.unlinkSync(path.join(uploads, name));
  }
}
console.log("Đã đặt lại dữ liệu. Chạy pnpm dev để chương trình tạo dữ liệu mẫu mới.");
