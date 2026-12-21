import Link from "next/link";
import type { ReactNode } from "react";

export function Badge({
  children,
  tone = "accent",
}: {
  children: ReactNode;
  tone?: "accent" | "ok" | "warn" | "danger" | "muted";
}) {
  const cls = tone === "accent" ? "badge" : `badge badge-${tone}`;
  return <span className={cls}>{children}</span>;
}

export function statusTone(status: string): "accent" | "ok" | "warn" | "danger" | "muted" {
  if (["xong", "da_duyet", "dang"].includes(status)) return "ok";
  if (["de_xuat", "duyet", "cho_truong_phong", "da_trinh", "tam", "cho", "chuanbi"].includes(status)) return "warn";
  if (["huy", "khong_duyet"].includes(status)) return "danger";
  if (["y", "soan", "moi"].includes(status)) return "muted";
  return "accent"; // dang làm, đang chạy, đang diễn ra...
}

export function Flash({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const ok = typeof searchParams.thongbao === "string" ? searchParams.thongbao : "";
  const err = typeof searchParams.loi === "string" ? searchParams.loi : "";
  if (!ok && !err) return null;
  return (
    <div role={err ? "alert" : "status"} className={`flash ${err ? "flash-err" : "flash-ok"}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
        style={{ flexShrink: 0, marginTop: 1 }}>
        {err
          ? <path d="M12 8v5M12 16.5v.01M10.3 3.9L2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          : <path d="M20 6L9 17l-5-5" />}
      </svg>
      <span>{err || ok}</span>
    </div>
  );
}

export function EmptyState({
  message,
  actionLabel,
  actionHref,
}: {
  message: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="card empty-state">
      <div className="empty-icon" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.3-4.3M8.5 11h5" />
        </svg>
      </div>
      <p className="muted">{message}</p>
      {actionLabel && actionHref ? (
        <Link className="btn btn-primary" href={actionHref}>{actionLabel}</Link>
      ) : null}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex", justifyContent: "space-between", alignItems: "flex-start",
        gap: 16, marginBottom: 20, flexWrap: "wrap",
      }}
    >
      <div style={{ minWidth: 0 }}>
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </div>
      {children ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function StatCard({
  label, value, href, tone,
}: {
  label: string; value: string | number; href: string;
  tone?: "danger" | "warn" | "ok";
}) {
  const color =
    tone === "danger" ? "var(--danger)" :
    tone === "warn" ? "var(--warn)" :
    tone === "ok" ? "var(--ok)" : "var(--text)";
  return (
    <Link
      href={href}
      className="card stat-card"
      data-tone={tone ?? "accent"}
      style={{ display: "block", color: "var(--text)", minWidth: 160, flex: "1 1 160px", padding: "15px 18px 15px 20px" }}
    >
      <div className="stat-label">{label}</div>
      <div className="big-number" style={{ color, marginTop: 3 }}>{value}</div>
    </Link>
  );
}

export function ProgressBar({ percent, state }: { percent: number; state?: string }) {
  const cls = state === "danger" ? "progress progress-danger" :
    state === "warn" ? "progress progress-warn" : "progress";
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className={cls} role="progressbar" aria-valuenow={Math.round(clamped)}
      aria-valuemin={0} aria-valuemax={100}
      aria-label={`Đã dùng ${Math.round(percent)} phần trăm`}>
      <div style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function Ve({ path }: { path: string }) {
  return <input type="hidden" name="_ve" value={path} />;
}
