import fs from "node:fs";
import path from "node:path";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return new Response("Chưa đăng nhập.", { status: 401 });
  const { name } = await params;
  const safeName = path.basename(name);
  const ext = path.extname(safeName).toLowerCase();
  if (!MIME[ext]) return new Response("Loại tệp không được phép.", { status: 400 });
  const filePath = path.join(process.cwd(), "data", "uploads", safeName);
  if (!fs.existsSync(filePath)) return new Response("Không tìm thấy tệp.", { status: 404 });
  return new Response(fs.readFileSync(filePath), {
    headers: { "Content-Type": MIME[ext], "Cache-Control": "private, max-age=3600" },
  });
}
