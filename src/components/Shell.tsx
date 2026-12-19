import Link from "next/link";
import type { ReactNode } from "react";
import { one } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/domain";
import { dangXuat } from "@/lib/actions";
import type { CurrentUser } from "@/lib/auth";
import SearchBox from "./SearchBox";

const NAV: Array<{ href: string; label: string; adminOnly?: boolean }> = [
  { href: "/", label: "Tổng quan" },
  { href: "/du-an", label: "Dự án" },
  { href: "/viec", label: "Công việc" },
  { href: "/noi-dung", label: "Lịch nội dung" },
  { href: "/chien-dich", label: "Chiến dịch" },
  { href: "/su-kien", label: "Sự kiện" },
  { href: "/doi-tac", label: "Đối tác" },
  { href: "/to-trinh", label: "Tờ trình" },
  { href: "/moodboard", label: "Moodboard (bảng cảm hứng)" },
  { href: "/bao-cao", label: "Báo cáo kỳ" },
  { href: "/thong-bao", label: "Thông báo" },
  { href: "/quan-tri/nguoi-dung", label: "Quản lý người dùng", adminOnly: true },
  { href: "/quan-tri/goi-viec", label: "Gói việc mẫu" },
  { href: "/quan-tri/nhat-ky", label: "Nhật ký hoạt động", adminOnly: true },
];

export default function Shell({
  user,
  active,
  children,
}: {
  user: CurrentUser;
  active: string;
  children: ReactNode;
}) {
  const unread = one<{ c: number }>(
    "SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL",
    user.id,
  )?.c ?? 0;
  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <aside
        className="no-print"
        style={{
          width: 240, flexShrink: 0, background: "var(--surface)",
          borderRight: "1px solid var(--line)", padding: "20px 14px",
          position: "sticky", top: 0, height: "100vh", overflowY: "auto",
        }}
      >
        <div style={{ padding: "0 8px 18px" }}>
          <div style={{ fontWeight: 600, fontSize: 16 }}>Phòng Marketing</div>
          <div className="small muted">Quản lý dự án và công việc</div>
        </div>
        <nav aria-label="Điều hướng chính">
          {NAV.filter((n) => !n.adminOnly || user.role === "truongphong").map((n) => {
            const isActive = active === n.href || (n.href !== "/" && active.startsWith(n.href));
            return (
              <Link
                key={n.href}
                href={n.href}
                style={{
                  display: "block", padding: "8px 10px", borderRadius: 8, marginBottom: 2,
                  color: isActive ? "var(--accent)" : "var(--text)",
                  background: isActive ? "var(--accent-soft)" : "transparent",
                  fontWeight: isActive ? 600 : 400,
                }}
              >
                {n.label}
                {n.href === "/thong-bao" && unread > 0 ? (
                  <span className="badge badge-danger" style={{ marginLeft: 8 }}>{unread}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        <div style={{ borderTop: "1px solid var(--line)", marginTop: 18, paddingTop: 14 }}>
          <div style={{ padding: "0 8px" }}>
            <div style={{ fontWeight: 600 }}>{user.full_name}</div>
            <div className="small muted">{ROLE_LABELS[user.role] ?? user.role}</div>
            <div className="small muted" style={{ wordBreak: "break-all" }}>{user.email}</div>
          </div>
          <div style={{ display: "flex", gap: 8, padding: "10px 8px 0" }}>
            <Link className="btn btn-sm" href="/doi-mat-khau">Đổi mật khẩu</Link>
            <form action={dangXuat}>
              <button className="btn btn-sm" type="submit">Đăng xuất</button>
            </form>
          </div>
        </div>
      </aside>
      <div style={{ flex: 1, minWidth: 0 }}>
        <header
          className="no-print"
          style={{
            height: 56, display: "flex", alignItems: "center", gap: 16,
            padding: "0 24px", borderBottom: "1px solid var(--line)",
            background: "var(--surface)", position: "sticky", top: 0, zIndex: 20,
          }}
        >
          <SearchBox />
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 14 }}>
            <Link href="/thong-bao" aria-label={`Thông báo, ${unread} chưa đọc`}>
              Thông báo
              {unread > 0 ? (
                <span className="badge badge-danger" style={{ marginLeft: 6 }}>{unread}</span>
              ) : null}
            </Link>
            <span className="muted small">{ROLE_LABELS[user.role] ?? user.role}</span>
          </div>
        </header>
        <main className="print-area" style={{ maxWidth: 1280, margin: "0 auto", padding: 24 }}>
          {children}
        </main>
      </div>
    </div>
  );
}
