import Link from "next/link";
import { requireUser } from "@/lib/auth";
import {
  formatDate, formatMoney, formatMetric, formatPercent, campaignMetrics,
  todayIso, addDays, type CampaignTotals,
} from "@/lib/domain";
import {
  reportByProject, reportByChannel, reportByDay, reportTotals, reportBudget,
  type ReportRow,
} from "@/lib/report";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge } from "@/components/ui";
import { sp, projectOptions, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

function periodShortcuts(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  const monday = addDays(today, -weekday);
  const first = `${y}-${String(m).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return [
    { label: "Tuần này", from: monday, to: addDays(monday, 6) },
    { label: "Tháng này", from: first, to: last },
    { label: "Ngày 01 đến 15 tháng này", from: first, to: `${y}-${String(m).padStart(2, "0")}-15` },
    { label: "Ngày 16 đến cuối tháng", from: `${y}-${String(m).padStart(2, "0")}-16`, to: last },
    { label: "14 ngày gần nhất", from: addDays(today, -13), to: today },
  ];
}

export default async function BaoCaoPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  if (user.role !== "truongphong" && user.role !== "tonghop") {
    return (
      <Shell user={user} active="/bao-cao">
        <PageHeader title="Báo cáo kỳ" subtitle="Báo cáo ngân sách toàn phòng do trưởng phòng và vị trí tổng hợp xem." />
        <section className="card">
          <p style={{ margin: 0 }}>
            Vị trí của bạn xem tiến độ việc và bài của mình ở trang Tổng quan.
            Cần số liệu báo cáo, hãy liên hệ trưởng phòng hoặc vị trí tổng hợp.
          </p>
        </section>
      </Shell>
    );
  }
  const today = todayIso();
  const realDate = (v: string) => {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return dt.getUTCFullYear() === +m[1] && dt.getUTCMonth() === +m[2] - 1 && dt.getUTCDate() === +m[3];
  };
  let from = sp(params, "tuNgay") || addDays(today, -13);
  let to = sp(params, "denNgay") || today;
  if (!realDate(from) || !realDate(to) || from > to) {
    from = addDays(today, -13);
    to = today;
  }
  const projectId = sp(params, "duAn");
  const byProject = reportByProject(from, to, projectId);
  const byChannel = reportByChannel(from, to, projectId);
  const byDay = reportByDay(from, to, projectId);
  const budget = reportBudget(projectId);
  const excelHref = `/api/bao-cao/excel?tuNgay=${from}&denNgay=${to}&duAn=${projectId}`;

  return (
    <Shell user={user} active="/bao-cao">
      <PageHeader
        title="Báo cáo kỳ"
        subtitle={`Kỳ ${formatDate(from)} đến ${formatDate(to)}.`}
      >
        <a className="btn btn-primary" href={excelHref}>Xuất Excel</a>
      </PageHeader>
      <Flash searchParams={params} />

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {periodShortcuts(today).map((s) => (
            <Link
              key={s.label}
              className="btn btn-sm"
              href={`/bao-cao?tuNgay=${s.from}&denNgay=${s.to}&duAn=${projectId}`}
              style={from === s.from && to === s.to
                ? { background: "var(--accent-soft)", fontWeight: 600 } : undefined}
            >
              {s.label}
            </Link>
          ))}
        </div>
        <form method="get" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
          <div>
            <label className="label" htmlFor="tuNgay">Từ ngày</label>
            <input id="tuNgay" name="tuNgay" type="date" className="input" defaultValue={from} />
          </div>
          <div>
            <label className="label" htmlFor="denNgay">Đến ngày</label>
            <input id="denNgay" name="denNgay" type="date" className="input" defaultValue={to} />
          </div>
          <div>
            <label className="label" htmlFor="duAn">Dự án</label>
            <select id="duAn" name="duAn" className="input" defaultValue={projectId} style={{ width: 240 }}>
              <option value="">Tất cả dự án</option>
              {projectOptions().map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary">Xem báo cáo</button>
        </form>
      </div>

      <ReportTable title="Theo dự án" firstColumn="Dự án" rows={byProject} />
      <ReportTable title="Theo kênh" firstColumn="Kênh" rows={byChannel} />
      <ReportTable
        title="Theo ngày"
        firstColumn="Ngày"
        rows={byDay.map((r) => ({ ...r, label: formatDate(r.label) }))}
      />

      <section className="card" style={{ marginBottom: 16, overflowX: "auto" }}>
        <h2 className="section-title">
          Ngân sách theo nhóm {projectId ? "của dự án đang xem" : "của tất cả dự án"}
        </h2>
        <table>
          <thead>
            <tr><th>Nhóm</th><th className="num">Kế hoạch</th><th className="num">Đã chi</th><th className="num">Còn lại</th><th className="num">Phần trăm đã chi</th></tr>
          </thead>
          <tbody>
            {budget.map((b) => (
              <tr key={b.label}>
                <td>{b.label}</td>
                <td className="num">{formatMoney(b.planned)}</td>
                <td className="num">{formatMoney(b.spent)}</td>
                <td className="num">{formatMoney(b.remaining)}</td>
                <td className="num">
                  {b.planned ? (
                    <Badge tone={b.spent >= b.planned ? "danger" : b.spent >= b.planned * 0.9 ? "warn" : "ok"}>
                      {Math.round((b.spent / b.planned) * 100)}%
                    </Badge>
                  ) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </Shell>
  );
}

function ReportTable({
  title, firstColumn, rows,
}: {
  title: string; firstColumn: string; rows: ReportRow[];
}) {
  const totals = reportTotals(rows);
  return (
    <section className="card" style={{ marginBottom: 16, overflowX: "auto" }}>
      <h2 className="section-title">{title}</h2>
      <p className="small muted" style={{ margin: "-6px 0 10px" }}>
        CP là chi phí, tính bằng đồng. Tỉ lệ chuyển: khách sang đến xem / đến xem sang giao dịch.
      </p>
      {rows.length === 0 ? (
        <p className="muted">Không có số liệu trong kỳ đã chọn.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>{firstColumn}</th><th className="num">Chi tiêu</th>
              <th className="num">Hiển thị</th><th className="num">Nhấp</th>
              <th className="num">Khách</th><th className="num">Đến xem</th>
              <th className="num">Giao dịch</th>
              <th className="num" title="Chi phí mỗi khách để lại thông tin">CP/khách</th>
              <th className="num" title="Chi phí mỗi lượt khách đến xem">CP/đến xem</th>
              <th className="num" title="Chi phí mỗi giao dịch">CP/giao dịch</th>
              <th className="num" title="Khách sang đến xem / đến xem sang giao dịch">Tỉ lệ chuyển</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <ReportLine key={r.key} label={r.label} totals={r} />
            ))}
            <ReportLine label="Tổng" totals={totals} bold />
          </tbody>
        </table>
      )}
    </section>
  );
}

function ReportLine({
  label, totals, bold,
}: {
  label: string; totals: CampaignTotals; bold?: boolean;
}) {
  const m = campaignMetrics(totals);
  const style = bold ? { fontWeight: 700 } : undefined;
  const money = (v: number | null) => (v === null ? "—" : formatMetric(v));
  return (
    <tr style={style}>
      <td>{label}</td>
      <td className="num">{formatMoney(totals.spend)}</td>
      <td className="num">{totals.impressions.toLocaleString("vi-VN")}</td>
      <td className="num">{totals.clicks.toLocaleString("vi-VN")}</td>
      <td className="num">{totals.leads}</td>
      <td className="num">{totals.visits}</td>
      <td className="num">{totals.deals}</td>
      <td className="num">{money(m.costPerLead)}</td>
      <td className="num">{money(m.costPerVisit)}</td>
      <td className="num">{money(m.costPerDeal)}</td>
      <td className="num">{formatPercent(m.visitRate)} / {formatPercent(m.dealRate)}</td>
    </tr>
  );
}
