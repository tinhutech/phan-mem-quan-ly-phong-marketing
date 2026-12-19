import Link from "next/link";
import type { ReactNode } from "react";

export function Badge({
  children,
  tone = "accent",
}: {
  children: ReactNode;
  tone?: "accent" | "ok" | "warn" | "danger" | "muted";
}) {
  const cls =
    tone === "accent" ? "badge" : `badge badge-${tone}`;
  return <span className={cls}>{children}</span>;
}

export function statusTone(status: string): "accent" | "ok" | "warn" | "danger" | "muted" {
  if (["xong", "dang", "da_duyet", "da_dang"].includes(status)) return "ok";
  if (["duyet", "cho_truong_phong", "da_trinh", "tam", "cho"].includes(status)) return "warn";
  if (["huy", "khong_duyet"].includes(status)) return "danger";
  if (["y", "soan", "moi"].includes(status)) return "muted";
  return "accent";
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
    <div
      role="status"
      className="card"
      style={{
        marginBottom: 16,
        borderColor: err ? "var(--danger)" : "var(--ok)",
        background: err ? "var(--danger-soft)" : "var(--ok-soft)",
        color: err ? "var(--danger)" : "var(--ok)",
        fontWeight: 500,
      }}
    >
      {err || ok}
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
    <div className="card" style={{ textAlign: "center", padding: 32 }}>
      <p className="muted" style={{ marginTop: 0 }}>{message}</p>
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
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="muted" style={{ margin: "4px 0 0" }}>{subtitle}</p> : null}
      </div>
      {children ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{children}</div> : null}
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
      className="card"
      style={{ display: "block", color: "var(--text)", minWidth: 150, flex: "1 1 150px" }}
    >
      <div className="small muted">{label}</div>
      <div className="big-number" style={{ color }}>{value}</div>
    </Link>
  );
}

export function ProgressBar({ percent, state }: { percent: number; state?: string }) {
  const cls = state === "danger" ? "progress progress-danger" :
    state === "warn" ? "progress progress-warn" : "progress";
  return (
    <div className={cls} aria-label={`Đã dùng ${Math.round(percent)} phần trăm`}>
      <div style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
    </div>
  );
}

export function Ve({ path }: { path: string }) {
  return <input type="hidden" name="_ve" value={path} />;
}
