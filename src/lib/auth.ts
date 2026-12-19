import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { one, run, nowIso } from "./db";

export interface CurrentUser {
  id: string;
  full_name: string;
  email: string;
  role: string;
  phone: string;
  is_active: number;
  must_change_password: number;
}

export const SESSION_COOKIE = "phien_dang_nhap";

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies();
  const sid = store.get(SESSION_COOKIE)?.value;
  if (!sid) return null;
  const user = one<CurrentUser & { expires_at: string }>(
    `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.is_active,
            u.must_change_password, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    sid,
  );
  if (!user || !user.is_active) return null;
  if (new Date(user.expires_at).getTime() < Date.now()) return null;
  return user;
}

export async function requireUser(
  options: { allowMustChangePassword?: boolean } = {},
): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/dang-nhap");
  // Mật khẩu tạm chưa đổi thì chưa vào được trang nào khác,
  // kể cả khi gõ thẳng địa chỉ (không chỉ chặn ở trang tổng quan).
  if (user.must_change_password && !options.allowMustChangePassword) {
    redirect("/doi-mat-khau");
  }
  return user;
}

export async function createSession(userId: string) {
  const sid = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  run(
    "INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?,?,?,?)",
    sid,
    userId,
    nowIso(),
    expires,
  );
  const store = await cookies();
  store.set(SESSION_COOKIE, sid, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 3600,
  });
}

export async function destroySession() {
  const store = await cookies();
  const sid = store.get(SESSION_COOKIE)?.value;
  if (sid) run("DELETE FROM sessions WHERE id = ?", sid);
  store.delete(SESSION_COOKIE);
}
