import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, one, catalogLabel, campaignTotals } from "@/lib/db";
import {
  CAMPAIGN_STATUS_LABELS, can, formatMoney, formatMoneyFull, formatMetric,
  formatPercent, formatDate, campaignMetrics, todayIso, addDays,
} from "@/lib/domain";
import { luuSoLieuNgay, xoaSoLieuNgay, doiTrangThaiChienDich } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve, ProgressBar, StatCard } from "@/components/ui";
import CsvImport from "@/components/CsvImport";
import { projectName, userName, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ChiTietChienDichPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const campaign = one<{
    id: string; name: string; project_id: string; channel_code: string;
    status: string; budget: number; start_date: string | null; end_date: string | null;
    owner_id: string | null; note: string;
  }>("SELECT * FROM campaigns WHERE id = ?", id);
  if (!campaign) notFound();
  const back = `/chien-dich/${id}`;
  const totals = campaignTotals(id);
  const m = campaignMetrics(totals);
  const daily = all<{
    day: string; spend: number; impressions: number; clicks: number;
    leads: number; visits: number; deals: number;
  }>(
    "SELECT day, spend, impressions, clicks, leads, visits, deals FROM campaign_daily WHERE campaign_id = ? ORDER BY day DESC",
    id,
  );
  const today = todayIso();
  const pct = campaign.budget ? (totals.spend / campaign.budget) * 100 : 0;
  const canEnter = can(user.role, "nhapSoLieu");

  return (
    <Shell user={user} active="/chien-dich">
      <PageHeader
        title={campaign.name}
        subtitle={`${projectName(campaign.project_id)} · ${catalogLabel("channel", campaign.channel_code)} · phụ trách ${userName(campaign.owner_id)} · ${formatDate(campaign.start_date)} đến ${formatDate(campaign.end_date)}`}
      >
        <Badge tone={statusTone(campaign.status)}>{CAMPAIGN_STATUS_LABELS[campaign.status] ?? campaign.status}</Badge>
        <Link className="btn" href="/chien-dich">Về danh sách chiến dịch</Link>
      </PageHeader>
      <Flash searchParams={query} />
      {pct >= 100 ? (
        <div className="card" style={{ borderColor: "var(--danger)", background: "var(--danger-soft)", color: "var(--danger)", marginBottom: 16 }}>
          Cảnh báo: chiến dịch đã chi vượt ngân sách ({formatMoney(totals.spend)} trên {formatMoney(campaign.budget)}).
        </div>
      ) : null}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <StatCard label="Đã chi" value={formatMoney(totals.spend)} href={back} />
        <StatCard label="Khách để lại thông tin" value={totals.leads} href={back} />
        <StatCard label="Khách đến xem" value={totals.visits} href={back} />
        <StatCard label="Giao dịch" value={totals.deals} href={back} />
        <StatCard label="Chi phí mỗi khách (đồng)" value={m.costPerLead === null ? "—" : formatMetric(m.costPerLead)} href={back} />
        <StatCard label="Chi phí mỗi giao dịch (đồng)" value={m.costPerDeal === null ? "—" : formatMetric(m.costPerDeal)} href={back} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(380px, 100%), 1fr))", gap: 16, marginBottom: 16 }}>
        <section className="card">
          <h2 className="section-title">Phễu khách hàng</h2>
          <table>
            <tbody>
              <tr><td>Hiển thị</td><td className="num">{totals.impressions.toLocaleString("vi-VN")}</td>
                <td className="muted">Tỉ lệ nhấp: {formatPercent(m.ctr)}</td></tr>
              <tr><td>Nhấp</td><td className="num">{totals.clicks.toLocaleString("vi-VN")}</td><td /></tr>
              <tr><td>Khách để lại thông tin</td><td className="num">{totals.leads}</td>
                <td className="muted">Sang đến xem: {formatPercent(m.visitRate)}</td></tr>
              <tr><td>Khách đến xem</td><td className="num">{totals.visits}</td>
                <td className="muted">Sang giao dịch: {formatPercent(m.dealRate)}</td></tr>
              <tr><td>Giao dịch</td><td className="num">{totals.deals}</td><td /></tr>
            </tbody>
          </table>
          <p className="small muted">
            Chi phí mỗi khách thấp chưa chắc tốt, nên đối chiếu với chi phí mỗi giao dịch.
            Chỉ số chia cho 0 được hiện dấu gạch ngang.
          </p>
        </section>

        <section className="card">
          <h2 className="section-title">Chỉ số chi phí</h2>
          <table>
            <tbody>
              <tr><td>Ngân sách chiến dịch</td><td className="num">{formatMoneyFull(campaign.budget)}</td></tr>
              <tr><td>Đã chi</td><td className="num">{formatMoneyFull(totals.spend)} ({Math.round(pct)}%)</td></tr>
              <tr><td>Chi phí mỗi khách</td><td className="num">{m.costPerLead === null ? "—" : `${formatMetric(m.costPerLead)} đồng`}</td></tr>
              <tr><td>Chi phí mỗi lượt đến xem</td><td className="num">{m.costPerVisit === null ? "—" : `${formatMetric(m.costPerVisit)} đồng`}</td></tr>
              <tr><td>Chi phí mỗi giao dịch</td><td className="num">{m.costPerDeal === null ? "—" : `${formatMetric(m.costPerDeal)} đồng`}</td></tr>
              <tr><td>Tỉ lệ khách sang đến xem</td><td className="num">{formatPercent(m.visitRate)}</td></tr>
              <tr><td>Tỉ lệ đến xem sang giao dịch</td><td className="num">{formatPercent(m.dealRate)}</td></tr>
              <tr><td>Tỉ lệ nhấp trên hiển thị</td><td className="num">{formatPercent(m.ctr)}</td></tr>
            </tbody>
          </table>
          <div style={{ marginTop: 12 }}>
            <ProgressBar percent={pct} state={pct >= 100 ? "danger" : pct >= 90 ? "warn" : "ok"} />
          </div>
          {campaign.note ? <p className="muted">{campaign.note}</p> : null}
          {can(user.role, "taoChienDich") ? (
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              {Object.entries(CAMPAIGN_STATUS_LABELS)
                .filter(([v]) => v !== campaign.status)
                .map(([v, l]) => (
                  <form key={v} action={doiTrangThaiChienDich}>
                    <Ve path={back} />
                    <input type="hidden" name="chienDichId" value={id} />
                    <input type="hidden" name="trangThaiMoi" value={v} />
                    <button type="submit" className="btn btn-sm">Chuyển sang {l}</button>
                  </form>
                ))}
            </div>
          ) : null}
        </section>
      </div>

      <section className="card" id="so-lieu-ngay" style={{ marginBottom: 16, overflowX: "auto" }}>
        <h2 className="section-title">Số liệu theo ngày ({daily.length} ngày đã nhập)</h2>
        <p className="small muted">
          Lưới nhập nhanh: sửa số ngay trên dòng rồi bấm Lưu dòng. Máy chủ kiểm tra ngày không ở
          tương lai xa, tổng khách đến xem không vượt tổng khách để lại thông tin và tổng giao
          dịch không vượt tổng khách đến xem.
        </p>
        <table>
          <thead>
            <tr>
              <th>Ngày</th><th className="num">Chi tiêu (đồng)</th><th className="num">Hiển thị</th>
              <th className="num">Nhấp</th><th className="num">Khách</th>
              <th className="num">Đến xem</th><th className="num">Giao dịch</th><th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {daily.map((d) => (
              <tr key={d.day}>
                <td>{formatDate(d.day)}</td>
                {canEnter ? (
                  <>
                    <td className="num" colSpan={6} style={{ padding: 6 }}>
                      <form action={luuSoLieuNgay} style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                        <Ve path={`${back}#so-lieu-ngay`} />
                        <input type="hidden" name="chienDichId" value={id} />
                        <input type="hidden" name="ngay" value={d.day} />
                        <NumInput name="chiTieu" value={d.spend} label={`Chi tiêu ngày ${formatDate(d.day)}`} wide />
                        <NumInput name="hienThi" value={d.impressions} label="Hiển thị" />
                        <NumInput name="nhap" value={d.clicks} label="Nhấp" />
                        <NumInput name="khach" value={d.leads} label="Khách" small />
                        <NumInput name="denXem" value={d.visits} label="Đến xem" small />
                        <NumInput name="giaoDich" value={d.deals} label="Giao dịch" small />
                        <button type="submit" className="btn btn-sm">Lưu dòng</button>
                      </form>
                    </td>
                    <td>
                      <form action={xoaSoLieuNgay}>
                        <Ve path={`${back}#so-lieu-ngay`} />
                        <input type="hidden" name="chienDichId" value={id} />
                        <input type="hidden" name="ngay" value={d.day} />
                        <button type="submit" className="btn btn-sm btn-danger" data-confirm="Xóa dòng số liệu của ngày này?">Xóa</button>
                      </form>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="num">{d.spend.toLocaleString("vi-VN")}</td>
                    <td className="num">{d.impressions.toLocaleString("vi-VN")}</td>
                    <td className="num">{d.clicks.toLocaleString("vi-VN")}</td>
                    <td className="num">{d.leads}</td>
                    <td className="num">{d.visits}</td>
                    <td className="num">{d.deals}</td>
                    <td className="muted small">Chỉ xem</td>
                  </>
                )}
              </tr>
            ))}
            <tr>
              <td><strong>Tổng</strong></td>
              <td className="num"><strong>{totals.spend.toLocaleString("vi-VN")}</strong></td>
              <td className="num"><strong>{totals.impressions.toLocaleString("vi-VN")}</strong></td>
              <td className="num"><strong>{totals.clicks.toLocaleString("vi-VN")}</strong></td>
              <td className="num"><strong>{totals.leads}</strong></td>
              <td className="num"><strong>{totals.visits}</strong></td>
              <td className="num"><strong>{totals.deals}</strong></td>
              <td />
            </tr>
          </tbody>
        </table>

        {canEnter ? (
          <form action={luuSoLieuNgay} style={{ marginTop: 20 }}>
            <Ve path={`${back}#so-lieu-ngay`} />
            <input type="hidden" name="chienDichId" value={id} />
            <h3 className="section-title">Thêm số liệu một ngày</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(130px, 100%), 1fr))", gap: 12 }}>
              <div className="field">
                <label className="label" htmlFor="ngayMoi">Ngày</label>
                <input id="ngayMoi" name="ngay" type="date" className="input" defaultValue={addDays(today, 0)} />
              </div>
              {([
                ["chiTieu", "Chi tiêu (đồng)"], ["hienThi", "Hiển thị"], ["nhap", "Nhấp"],
                ["khach", "Khách"], ["denXem", "Đến xem"], ["giaoDich", "Giao dịch"],
              ] as Array<[string, string]>).map(([name, label]) => (
                <div className="field" key={name}>
                  <label className="label" htmlFor={`moi-${name}`}>{label}</label>
                  <input id={`moi-${name}`} name={name} type="number" min={0} defaultValue={0} className="input" />
                </div>
              ))}
            </div>
            <button type="submit" className="btn btn-primary">Lưu số liệu ngày</button>
          </form>
        ) : (
          <p className="muted">Vai trò của bạn chỉ xem số liệu. Digital marketing, marketing tổng hợp và trưởng phòng mới nhập được.</p>
        )}
      </section>

      {canEnter ? (
        <section className="card" id="nhap-csv">
          <h2 className="section-title">Nhập số liệu từ tệp CSV</h2>
          <CsvImport campaignId={id} back={`${back}#nhap-csv`} />
        </section>
      ) : null}
    </Shell>
  );
}

function NumInput({
  name, value, label, wide, small,
}: {
  name: string; value: number; label: string; wide?: boolean; small?: boolean;
}) {
  return (
    <input
      name={name}
      type="number"
      min={0}
      defaultValue={value}
      aria-label={label}
      className="input"
      style={{ width: wide ? 140 : small ? 76 : 104, textAlign: "right", padding: "5px 8px" }}
    />
  );
}
