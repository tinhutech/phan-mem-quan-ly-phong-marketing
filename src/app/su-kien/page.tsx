import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, one } from "@/lib/db";
import { EVENT_STATUS_LABELS, can, formatDate, formatMoney, todayIso, addDays } from "@/lib/domain";
import { taoSuKien } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve, EmptyState, ProgressBar } from "@/components/ui";
import { sp, activeUsers, projectOptions, projectName, type SearchParams } from "@/lib/queries";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function SuKienPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const fProject = sp(params, "duAn");
  const fStatus = sp(params, "trangThai");
  const today = todayIso();
  const events = all<{
    id: string; name: string; project_id: string | null; event_date: string | null;
    start_time: string; place: string; guests_expected: number; guests_actual: number | null;
    budget: number; status: string;
  }>(
    `SELECT id, name, project_id, event_date, start_time, place, guests_expected, guests_actual, budget, status
     FROM events WHERE (? = '' OR project_id = ?) AND (? = '' OR status = ?)
     ORDER BY event_date`,
    fProject, fProject, fStatus, fStatus,
  );
  const projects = projectOptions();

  return (
    <Shell user={user} active="/su-kien">
      <PageHeader title="Sự kiện" subtitle="Lễ mở bán, tri ân khách hàng và các chương trình của dự án.">
        {can(user.role, "suKien") ? (
          <details className="create-box">
            <summary className="btn btn-primary">Tạo sự kiện</summary>
            <form action={taoSuKien} className="card" style={{ marginTop: 12, width: 480, maxWidth: "92vw" }}>
              <Ve path="/su-kien" />
              <div className="field">
                <label className="label" htmlFor="ten">Tên sự kiện</label>
                <input id="ten" name="ten" required className="input" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="duAnId">Dự án</label>
                  <select id="duAnId" name="duAnId" className="input" defaultValue="">
                    <option value="">Không gắn dự án</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="nguoiPhuTrach">Người phụ trách</label>
                  <select id="nguoiPhuTrach" name="nguoiPhuTrach" className="input" defaultValue={user.id}>
                    {activeUsers().map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="ngay">Ngày tổ chức</label>
                  <input id="ngay" name="ngay" type="date" className="input" defaultValue={addDays(today, 14)} />
                </div>
                <div className="field">
                  <label className="label" htmlFor="gio">Giờ bắt đầu</label>
                  <input id="gio" name="gio" type="time" className="input" defaultValue="08:30" />
                </div>
                <div className="field">
                  <label className="label" htmlFor="khachDuKien">Khách dự kiến</label>
                  <input id="khachDuKien" name="khachDuKien" type="number" min={0} className="input" defaultValue={200} />
                </div>
                <div className="field">
                  <label className="label" htmlFor="nganSach">Ngân sách (đồng)</label>
                  <MoneyInput id="nganSach" name="nganSach" placeholder="Ví dụ: 300 triệu" />
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="diaDiem">Địa điểm</label>
                <input id="diaDiem" name="diaDiem" className="input" />
              </div>
              <label style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 12 }}>
                <input type="checkbox" name="danhSachMau" value="1" defaultChecked />
                Tạo kèm danh sách chuẩn bị mẫu
              </label>
              <div className="field">
                <label className="label" htmlFor="ghiChu">Ghi chú</label>
                <textarea id="ghiChu" name="ghiChu" rows={2} className="input" />
              </div>
              <button type="submit" className="btn btn-primary">Tạo sự kiện</button>
            </form>
          </details>
        ) : null}
      </PageHeader>
      <Flash searchParams={params} />

      <form method="get" className="card" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 16 }}>
        <div>
          <label className="label" htmlFor="loc-du-an">Dự án</label>
          <select id="loc-du-an" name="duAn" className="input" defaultValue={fProject} style={{ width: 220 }}>
            <option value="">Tất cả dự án</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="loc-trang-thai">Trạng thái</label>
          <select id="loc-trang-thai" name="trangThai" className="input" defaultValue={fStatus} style={{ width: 200 }}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(EVENT_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <button type="submit" className="btn">Lọc</button>
      </form>

      {events.length === 0 ? (
        <EmptyState message="Chưa có sự kiện nào khớp bộ lọc." actionLabel="Xem tất cả sự kiện" actionHref="/su-kien" />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(340px, 100%), 1fr))", gap: 16 }}>
          {events.map((e) => {
            const total = one<{ c: number }>(
              "SELECT COUNT(*) c FROM event_checklist WHERE event_id = ?", e.id,
            )?.c ?? 0;
            const doneCount = one<{ c: number }>(
              "SELECT COUNT(*) c FROM event_checklist WHERE event_id = ? AND done = 1", e.id,
            )?.c ?? 0;
            const spent = one<{ s: number }>(
              "SELECT COALESCE(SUM(amount),0) s FROM expenses WHERE event_id = ?", e.id,
            )?.s ?? 0;
            return (
              <article key={e.id} className="card">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <Link href={`/su-kien/${e.id}`} style={{ fontWeight: 600, fontSize: 16, color: "var(--text)" }}>
                    {e.name}
                  </Link>
                  <Badge tone={statusTone(e.status)}>{EVENT_STATUS_LABELS[e.status] ?? e.status}</Badge>
                </div>
                <p className="muted small" style={{ margin: "6px 0" }}>
                  {projectName(e.project_id)} · {formatDate(e.event_date)} {e.start_time} · {e.place || "Chưa ghi địa điểm"}
                </p>
                <p className="small" style={{ margin: "0 0 8px" }}>
                  Khách dự kiến {e.guests_expected}
                  {e.guests_actual !== null ? `, thực tế ${e.guests_actual}` : ""}.
                  Ngân sách {formatMoney(e.budget)}, đã chi {formatMoney(spent)}.
                </p>
                <div className="small muted" style={{ marginBottom: 4 }}>
                  Chuẩn bị: {doneCount} trên {total} mục
                </div>
                <ProgressBar percent={total ? (doneCount / total) * 100 : 0} />
              </article>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
