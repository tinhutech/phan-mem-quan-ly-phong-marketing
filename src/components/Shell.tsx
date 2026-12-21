import Link from "next/link";
import type { ReactNode } from "react";
import { one } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/domain";
import { dangXuat } from "@/lib/actions";
import type { CurrentUser } from "@/lib/auth";
import SearchBox from "./SearchBox";
import UxEnhancements from "./UxEnhancements";

/* Biểu tượng SVG inline, nét đơn giản, không thêm thư viện. */
function Icon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const ICONS: Record<string, string> = {
  "/": "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  "/du-an": "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M4 21h16M9 7h2m-2 4h2m-2 4h2M16 9h3a1 1 0 0 1 1 1v11",
  "/viec": "M9 6h11M9 12h11M9 18h11M4 5l1 1 2-2M4 11l1 1 2-2M4 17l1 1 2-2",
  "/noi-dung": "M5 4h14a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4 9h16M8 2v4M16 2v4M8 14h3M8 17h5",
  "/chien-dich": "M3 11l14-6v14L3 13zM3 11v2M7 13v6a2 2 0 0 0 4 0v-5",
  "/su-kien": "M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  "/doi-tac": "M8 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3 2.8-4.5 5.5-4.5S12.9 17 13.5 20M16 5.5a3.5 3.5 0 0 1 0 6.5M17.5 15.7c2.2.4 3.6 1.8 4 4.3",
  "/to-trinh": "M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6",
  "/moodboard": "M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 16l5-5 3 3 3-3 5 5M9 9a1.6 1.6 0 1 0 0-.01",
  "/bao-cao": "M4 20V10M10 20V4M16 20v-8M22 20H2",
  "/thong-bao": "M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 20a2.2 2.2 0 0 0 4 0",
  "/quan-tri/nguoi-dung": "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c.8-3.8 4-5.5 8-5.5s7.2 1.7 8 5.5",
  "/quan-tri/goi-viec": "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  "/quan-tri/nhat-ky": "M12 8v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z",
};

const NAV: Array<{ href: string; label: string; group: string; adminOnly?: boolean; roles?: string[] }> = [
  { href: "/", label: "Tổng quan", group: "Công việc" },
  { href: "/du-an", label: "Dự án", group: "Công việc" },
  { href: "/viec", label: "Công việc", group: "Công việc" },
  { href: "/noi-dung", label: "Lịch nội dung", group: "Công việc" },
  { href: "/chien-dich", label: "Chiến dịch", group: "Công việc" },
  { href: "/su-kien", label: "Sự kiện", group: "Công việc" },
  { href: "/quan-tri/goi-viec", label: "Gói việc mẫu", group: "Công việc" },
  { href: "/doi-tac", label: "Đối tác", group: "Hồ sơ" },
  { href: "/to-trinh", label: "Tờ trình", group: "Hồ sơ" },
  { href: "/moodboard", label: "Moodboard", group: "Hồ sơ" },
  { href: "/bao-cao", label: "Báo cáo kỳ", group: "Hồ sơ", roles: ["truongphong", "tonghop"] },
  { href: "/quan-tri/nguoi-dung", label: "Quản lý người dùng", group: "Quản trị", adminOnly: true },
  { href: "/quan-tri/nhat-ky", label: "Nhật ký hoạt động", group: "Quản trị", adminOnly: true },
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
  const items = NAV.filter((n) => (!n.adminOnly || user.role === "truongphong") && (!n.roles || n.roles.includes(user.role)));
  let lastGroup = "";
  return (
    <div className="shell">
      <aside className="sidebar no-print">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 11l14-6v14L3 13zM7 13v6a2 2 0 0 0 4 0v-5" />
            </svg>
          </div>
          <div>
            <div className="brand-name">Phòng Marketing</div>
            <div className="brand-sub">Dự án và công việc</div>
          </div>
        </div>
        <nav aria-label="Điều hướng chính">
          {items.map((n) => {
            const isActive = active === n.href || (n.href !== "/" && active.startsWith(n.href));
            const groupLabel = n.group !== lastGroup ? n.group : null;
            lastGroup = n.group;
            return (
              <span key={n.href} style={{ display: "contents" }}>
                {groupLabel ? <div className="nav-group-label">{groupLabel}</div> : null}
                <Link href={n.href} className={isActive ? "nav-item active" : "nav-item"}
                  aria-current={isActive ? "page" : undefined}>
                  <Icon d={ICONS[n.href] ?? ICONS["/"]} />
                  {n.label}
                  {n.href === "/thong-bao" && unread > 0 ? (
                    <span className="nav-count">{unread}</span>
                  ) : null}
                </Link>
              </span>
            );
          })}
        </nav>
        <div className="sidebar-user">
          <div>
            <div className="user-name">{user.full_name}</div>
            <div className="user-meta">{ROLE_LABELS[user.role] ?? user.role}</div>
            <div className="user-meta">{user.email.replace("@", "@\u200b")}</div>
          </div>
          <div className="user-actions">
            <Link className="btn btn-sm" href="/doi-mat-khau">Đổi mật khẩu</Link>
            <form action={dangXuat}>
              <button className="btn btn-sm" type="submit">Đăng xuất</button>
            </form>
          </div>
        </div>
      </aside>
      <div className="shell-main">
        <header className="topbar no-print">
          <SearchBox />
          <div className="topbar-right">
            <Link href="/thong-bao" aria-label={`Thông báo, ${unread} chưa đọc`}
              style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text)", fontWeight: 500 }}>
              <Icon d={ICONS["/thong-bao"]} />
              <span className="notif-label">Thông báo</span>
              {unread > 0 ? <span className="badge badge-danger">{unread}</span> : null}
            </Link>
            <span className="role-chip">{ROLE_LABELS[user.role] ?? user.role}</span>
          </div>
        </header>
        <main className="page-body print-area">{children}</main>
        <UxEnhancements />
      </div>
    </div>
  );
}
