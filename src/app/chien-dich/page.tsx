import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, catalog, catalogLabel, campaignTotals } from "@/lib/db";
import {
  CAMPAIGN_STATUS_LABELS, can, formatMoney, formatMetric, campaignMetrics,
  todayIso, addDays,
} from "@/lib/domain";
import { taoChienDich } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve, EmptyState, ProgressBar } from "@/components/ui";
import { sp, activeUsers, projectOptions, projectName, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ChienDichPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const fProject = sp(params, "duAn");
  const fChannel = sp(params, "kenh");
  const fStatus = sp(params, "trangThai");
  const today = todayIso();
  const campaigns = all<{
    id: string; name: string; project_id: string; channel_code: string;
    status: string; budget: number; start_date: string | null; end_date: string | null;
  }>(
    `SELECT id, name, project_id, channel_code, status, budget, start_date, end_date
     FROM campaigns
     WHERE (? = '' OR project_id = ?) AND (? = '' OR channel_code = ?) AND (? = '' OR status = ?)
     ORDER BY name`,
    fProject, fProject, fChannel, fChannel, fStatus, fStatus,
  );
  const projects = projectOptions();

  return (
    <Shell user={user} active="/chien-dich">
      <PageHeader
        title="Chiến dịch quảng cáo"
        subtitle="Số liệu nhập theo ngày để tính chi phí mỗi khách, mỗi lượt đến xem và mỗi giao dịch."
      >
        {can(user.role, "taoChienDich") ? (
          <details className="create-box">
            <summary className="btn btn-primary">Tạo chiến dịch</summary>
            <form action={taoChienDich} className="card" style={{ marginTop: 12, width: 480, maxWidth: "92vw" }}>
              <Ve path="/chien-dich" />
              <div className="field">
                <label className="label" htmlFor="ten">Tên chiến dịch</label>
                <input id="ten" name="ten" required className="input" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="duAnId">Dự án</label>
                  <select id="duAnId" name="duAnId" className="input">
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="kenh">Kênh</label>
                  <select id="kenh" name="kenh" className="input">
                    {catalog("channel").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="nganSach">Ngân sách (đồng)</label>
                  <input id="nganSach" name="nganSach" className="input" inputMode="numeric" placeholder="Ví dụ: 450 triệu" />
                </div>
                <div className="field">
                  <label className="label" htmlFor="nguoiPhuTrach">Người phụ trách</label>
                  <select id="nguoiPhuTrach" name="nguoiPhuTrach" className="input" defaultValue={user.id}>
                    {activeUsers().map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="ngayBatDau">Ngày bắt đầu</label>
                  <input id="ngayBatDau" name="ngayBatDau" type="date" className="input" defaultValue={today} />
                </div>
                <div className="field">
                  <label className="label" htmlFor="ngayKetThuc">Ngày kết thúc</label>
                  <input id="ngayKetThuc" name="ngayKetThuc" type="date" className="input" defaultValue={addDays(today, 30)} />
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="ghiChu">Ghi chú</label>
                <textarea id="ghiChu" name="ghiChu" rows={2} className="input" />
              </div>
              <button type="submit" className="btn btn-primary">Tạo chiến dịch</button>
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
          <label className="label" htmlFor="loc-kenh">Kênh</label>
          <select id="loc-kenh" name="kenh" className="input" defaultValue={fChannel} style={{ width: 190 }}>
            <option value="">Tất cả kênh</option>
            {catalog("channel").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="loc-trang-thai">Trạng thái</label>
          <select id="loc-trang-thai" name="trangThai" className="input" defaultValue={fStatus} style={{ width: 190 }}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(CAMPAIGN_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <button type="submit" className="btn">Lọc</button>
      </form>

      {campaigns.length === 0 ? (
        <EmptyState message="Chưa có chiến dịch nào khớp bộ lọc." actionLabel="Xem tất cả chiến dịch" actionHref="/chien-dich" />
      ) : (
        <section className="card" style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Chiến dịch</th><th>Dự án</th><th>Kênh</th><th>Trạng thái</th>
                <th style={{ width: 220 }}>Đã chi trên ngân sách</th>
                <th className="num">Khách</th><th className="num">Đến xem</th>
                <th className="num">Giao dịch</th><th className="num">Chi phí mỗi khách</th>
                <th className="num">Chi phí mỗi giao dịch</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => {
                const totals = campaignTotals(c.id);
                const m = campaignMetrics(totals);
                const pct = c.budget ? (totals.spend / c.budget) * 100 : 0;
                return (
                  <tr key={c.id}>
                    <td><Link href={`/chien-dich/${c.id}`}>{c.name}</Link></td>
                    <td>{projectName(c.project_id)}</td>
                    <td>{catalogLabel("channel", c.channel_code)}</td>
                    <td><Badge tone={statusTone(c.status)}>{CAMPAIGN_STATUS_LABELS[c.status] ?? c.status}</Badge></td>
                    <td>
                      <div className="small">{formatMoney(totals.spend)} / {formatMoney(c.budget)} ({Math.round(pct)}%)</div>
                      <ProgressBar percent={pct} state={pct >= 100 ? "danger" : pct >= 90 ? "warn" : "ok"} />
                    </td>
                    <td className="num">{totals.leads}</td>
                    <td className="num">{totals.visits}</td>
                    <td className="num">{totals.deals}</td>
                    <td className="num">{m.costPerLead === null ? "—" : `${formatMetric(m.costPerLead)} đồng`}</td>
                    <td className="num">{m.costPerDeal === null ? "—" : `${formatMetric(m.costPerDeal)} đồng`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </Shell>
  );
}
