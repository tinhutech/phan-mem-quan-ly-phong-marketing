import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, one } from "@/lib/db";
import {
  PHASE_LABELS, PLAN_LABELS, can, formatDate, todayIso, diffDays, addDays,
} from "@/lib/domain";
import { taoDuAn } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, EmptyState, ProgressBar, Ve } from "@/components/ui";
import { sp, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DuAnPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const phase = sp(params, "giaiDoan");
  const showArchived = sp(params, "luuTru") === "1";
  const today = todayIso();
  const projects = all<{
    id: string; name: string; slug: string; developer: string; location: string;
    phase: string; plan_state: string; launch_date: string | null; archived: number;
  }>(
    `SELECT id, name, slug, developer, location, phase, plan_state, launch_date, archived
     FROM projects WHERE (? = '' OR phase = ?) AND (? = 1 OR archived = 0) ORDER BY name`,
    phase, phase, showArchived ? 1 : 0,
  );

  return (
    <Shell user={user} active="/du-an">
      <PageHeader title="Dự án" subtitle="Mỗi dự án gom việc, nội dung, chiến dịch, sự kiện và ngân sách của phòng.">
        {can(user.role, "taoDuAn") ? (
          <details className="create-box">
            <summary className="btn btn-primary">Tạo dự án</summary>
            <form action={taoDuAn} className="card" style={{ marginTop: 12, width: 420, maxWidth: "90vw" }}>
              <Ve path="/du-an" />
              <div className="field">
                <label className="label" htmlFor="ten">Tên dự án</label>
                <input id="ten" name="ten" required className="input" />
              </div>
              <div className="field">
                <label className="label" htmlFor="chuDauTu">Chủ đầu tư</label>
                <input id="chuDauTu" name="chuDauTu" className="input" />
              </div>
              <div className="field">
                <label className="label" htmlFor="diaDiem">Địa điểm</label>
                <input id="diaDiem" name="diaDiem" className="input" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="giaiDoan">Giai đoạn</label>
                  <select id="giaiDoan" name="giaiDoan" className="input" defaultValue="chuanbi">
                    {Object.entries(PHASE_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="ngayMoBan">Ngày mở bán</label>
                  <input id="ngayMoBan" name="ngayMoBan" type="date" className="input" defaultValue={addDays(today, 60)} />
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="moTa">Mô tả</label>
                <textarea id="moTa" name="moTa" rows={3} className="input" />
              </div>
              <button type="submit" className="btn btn-primary">Tạo dự án</button>
            </form>
          </details>
        ) : null}
      </PageHeader>
      <Flash searchParams={params} />

      <form method="get" className="card" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 16 }}>
        <div>
          <label className="label" htmlFor="loc-giai-doan">Giai đoạn</label>
          <select id="loc-giai-doan" name="giaiDoan" className="input" defaultValue={phase} style={{ width: 200 }}>
            <option value="">Tất cả giai đoạn</option>
            {Object.entries(PHASE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <label style={{ display: "flex", gap: 6, alignItems: "center", paddingBottom: 8 }}>
          <input type="checkbox" name="luuTru" value="1" defaultChecked={showArchived} />
          Hiện cả dự án đã lưu trữ
        </label>
        <button type="submit" className="btn">Lọc</button>
      </form>

      {projects.length === 0 ? (
        <EmptyState message="Chưa có dự án nào khớp bộ lọc." actionLabel="Xem tất cả dự án" actionHref="/du-an" />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(340px, 100%), 1fr))", gap: 16 }}>
          {projects.map((p) => {
            const total = one<{ c: number }>("SELECT COUNT(*) c FROM tasks WHERE project_id = ?", p.id)?.c ?? 0;
            const doneTasks = one<{ c: number }>(
              "SELECT COUNT(*) c FROM tasks WHERE project_id = ? AND status = 'xong'", p.id,
            )?.c ?? 0;
            const pct = total ? Math.round((doneTasks / total) * 100) : 0;
            return (
              <article key={p.id} className="card">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <Link href={`/du-an/${p.slug}`} style={{ fontWeight: 600, fontSize: 16, color: "var(--text)" }}>
                    {p.name}
                  </Link>
                  {p.archived ? <Badge tone="muted">Đã lưu trữ</Badge> : null}
                </div>
                <p className="muted small" style={{ margin: "6px 0" }}>
                  {p.developer || "Chưa ghi chủ đầu tư"} · {p.location || "Chưa ghi địa điểm"}
                </p>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                  <Badge>{PHASE_LABELS[p.phase] ?? p.phase}</Badge>
                  <Badge tone={p.plan_state === "da_duyet" ? "ok" : p.plan_state === "cho_duyet" ? "warn" : "muted"}>
                    {PLAN_LABELS[p.plan_state] ?? p.plan_state}
                  </Badge>
                </div>
                <p className="small" style={{ margin: "0 0 8px" }}>
                  {p.launch_date
                    ? diffDays(today, p.launch_date) >= 0
                      ? `Mở bán ${formatDate(p.launch_date)}, còn ${diffDays(today, p.launch_date)} ngày`
                      : `Đã mở bán ${formatDate(p.launch_date)}`
                    : "Chưa có ngày mở bán"}
                </p>
                <div className="small muted" style={{ marginBottom: 4 }}>
                  Tiến độ việc: {doneTasks} trên {total} việc ({pct}%)
                </div>
                <ProgressBar percent={pct} />
              </article>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
