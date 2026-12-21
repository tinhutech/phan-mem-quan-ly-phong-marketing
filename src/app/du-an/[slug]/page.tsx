import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, one, projectBudget, campaignTotals, catalog, catalogLabel } from "@/lib/db";
import {
  PHASE_LABELS, PLAN_LABELS, BUDGET_LABELS, TASK_STATUS_LABELS, CONTENT_STATUS_LABELS,
  CAMPAIGN_STATUS_LABELS, EVENT_STATUS_LABELS, PROPOSAL_STATUS_LABELS, PARTNER_STATUS_LABELS,
  ROLE_LABELS, can, formatMoney, formatMoneyFull, formatDate, budgetState,
  campaignMetrics, formatMetric, todayIso, diffDays,
} from "@/lib/domain";
import {
  suaDuAn, luuNganSach, themChiPhi, xoaChiPhi, tichBoCongCu,
  themMucBoCongCu, xoaMucBoCongCu, ganDoiTacVaoDuAn, xoaGanDoiTac, apDungGoiViec,
} from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, ProgressBar, Ve, EmptyState } from "@/components/ui";
import { sp, userName, type SearchParams } from "@/lib/queries";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

const TABS: Array<[string, string]> = [
  ["tong-quan", "Tổng quan"], ["viec", "Việc"], ["noi-dung", "Nội dung"],
  ["chien-dich", "Chiến dịch"], ["su-kien", "Sự kiện"], ["ngan-sach", "Ngân sách"],
  ["bo-cong-cu", "Bộ công cụ bán hàng"], ["to-trinh", "Tờ trình"],
  ["moodboard", "Moodboard"], ["doi-tac", "Đối tác"],
];

export default async function ChiTietDuAnPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const { slug } = await params;
  const query = await searchParams;
  const tab = sp(query, "the") || "tong-quan";
  const project = one<{
    id: string; name: string; slug: string; developer: string; location: string;
    description: string; phase: string; plan_state: string; launch_date: string | null;
    archived: number;
  }>("SELECT * FROM projects WHERE slug = ?", slug);
  if (!project) notFound();
  const back = `/du-an/${slug}?the=${tab}`;
  const today = todayIso();
  const budget = projectBudget(project.id);
  const totalPlanned = budget.reduce((a, b) => a + b.planned, 0);
  const totalSpent = budget.reduce((a, b) => a + b.spent, 0);

  return (
    <Shell user={user} active="/du-an">
      <PageHeader
        title={project.name}
        subtitle={`${project.developer || "Chưa ghi chủ đầu tư"} · ${project.location || "Chưa ghi địa điểm"}`}
      >
        <Badge>{PHASE_LABELS[project.phase] ?? project.phase}</Badge>
        <Badge tone={project.plan_state === "da_duyet" ? "ok" : project.plan_state === "cho_duyet" ? "warn" : "muted"}>
          {PLAN_LABELS[project.plan_state] ?? project.plan_state}
        </Badge>
        {project.launch_date ? (
          <Badge tone="muted">
            {diffDays(today, project.launch_date) >= 0
              ? `Còn ${diffDays(today, project.launch_date)} ngày đến mở bán`
              : `Đã mở bán ${formatDate(project.launch_date)}`}
          </Badge>
        ) : null}
      </PageHeader>
      <Flash searchParams={query} />

      <nav aria-label="Thẻ của dự án" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
        {TABS.map(([value, label]) => (
          <Link
            key={value}
            href={`/du-an/${slug}?the=${value}`}
            className="btn btn-sm"
            style={tab === value
              ? { background: "var(--accent-soft)", color: "var(--accent)", fontWeight: 600 }
              : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "tong-quan" ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(360px, 100%), 1fr))", gap: 16 }}>
          <section className="card">
            <h2 className="section-title">Thông tin dự án</h2>
            <p>{project.description || "Chưa có mô tả."}</p>
            <p className="muted">
              Ngân sách: đã chi {formatMoney(totalSpent)} trên kế hoạch {formatMoney(totalPlanned)}
              {totalPlanned ? ` (${Math.round((totalSpent / totalPlanned) * 100)}%)` : ""}.
            </p>
            <ProgressBar percent={totalPlanned ? (totalSpent / totalPlanned) * 100 : 0}
              state={budgetState(totalPlanned, totalSpent)} />
            {can(user.role, "taoTuGoiViec") ? (
              <form action={apDungGoiViec} style={{ marginTop: 20 }}>
                <Ve path={back} />
                <input type="hidden" name="duAnId" value={project.id} />
                <h3 className="section-title">Tạo việc từ gói mẫu</h3>
                <div className="field">
                  <label className="label" htmlFor="goiId">Gói việc mẫu</label>
                  <select id="goiId" name="goiId" className="input">
                    {all<{ id: string; name: string; anchor_label: string }>(
                      "SELECT id, name, anchor_label FROM task_packs WHERE active = 1 ORDER BY name",
                    ).map((p) => (
                      <option key={p.id} value={p.id}>{p.name} (mốc: {p.anchor_label})</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="ngayMoc">Ngày mốc</label>
                  <input id="ngayMoc" name="ngayMoc" type="date" className="input"
                    defaultValue={project.launch_date ?? today} />
                </div>
                <button type="submit" className="btn btn-primary">Tạo việc từ gói mẫu</button>
              </form>
            ) : null}
          </section>
          {can(user.role, "taoDuAn") ? (
            <form action={suaDuAn} className="card">
              <Ve path={back} />
              <input type="hidden" name="duAnId" value={project.id} />
              <h2 className="section-title">Sửa dự án và đổi giai đoạn</h2>
              <div className="field">
                <label className="label" htmlFor="chuDauTu">Chủ đầu tư</label>
                <input id="chuDauTu" name="chuDauTu" className="input" defaultValue={project.developer} />
              </div>
              <div className="field">
                <label className="label" htmlFor="diaDiem">Địa điểm</label>
                <input id="diaDiem" name="diaDiem" className="input" defaultValue={project.location} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="giaiDoan">Giai đoạn</label>
                  <select id="giaiDoan" name="giaiDoan" className="input" defaultValue={project.phase}>
                    {Object.entries(PHASE_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="ngayMoBan">Ngày mở bán</label>
                  <input id="ngayMoBan" name="ngayMoBan" type="date" className="input"
                    defaultValue={project.launch_date ?? ""} />
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="moTa">Mô tả</label>
                <textarea id="moTa" name="moTa" rows={3} className="input" defaultValue={project.description} />
              </div>
              <label style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 12 }}>
                <input type="checkbox" name="luuTru" value="1" defaultChecked={Boolean(project.archived)} />
                Lưu trữ dự án (vẫn xem được, ẩn khỏi danh sách mặc định)
              </label>
              <button type="submit" className="btn btn-primary">Lưu dự án</button>
            </form>
          ) : null}
        </div>
      ) : null}

      {tab === "viec" ? (
        <section className="card">
          <h2 className="section-title">Công việc của dự án</h2>
          <SimpleTable
            head={["Việc", "Trạng thái", "Người làm", "Hạn"]}
            rows={all<{ id: string; title: string; status: string; assignee_id: string | null; assignee_role: string; due_date: string | null }>(
              "SELECT id, title, status, assignee_id, assignee_role, due_date FROM tasks WHERE project_id = ? ORDER BY due_date",
              project.id,
            ).map((t) => [
              <Link key="t" href={`/viec/${t.id}`}>{t.title}</Link>,
              <Badge key="s" tone={statusTone(t.status)}>{TASK_STATUS_LABELS[t.status] ?? t.status}</Badge>,
              t.assignee_id ? userName(t.assignee_id) : `${ROLE_LABELS[t.assignee_role]} (chưa có người)`,
              formatDate(t.due_date),
            ])}
            empty="Dự án chưa có công việc nào."
          />
          <p><Link href={`/viec?duAn=${project.id}`}>Mở bảng việc đã lọc theo dự án này</Link></p>
        </section>
      ) : null}

      {tab === "noi-dung" ? (
        <section className="card">
          <h2 className="section-title">Bài đăng của dự án</h2>
          <SimpleTable
            head={["Bài", "Kênh", "Trạng thái", "Ngày đăng"]}
            rows={all<{ id: string; title: string; channel_code: string; status: string; publish_date: string | null }>(
              "SELECT id, title, channel_code, status, publish_date FROM content_items WHERE project_id = ? ORDER BY publish_date",
              project.id,
            ).map((c) => [
              <Link key="t" href={`/noi-dung/${c.id}`}>{c.title}</Link>,
              catalogLabel("channel", c.channel_code),
              <Badge key="s" tone={statusTone(c.status)}>{CONTENT_STATUS_LABELS[c.status] ?? c.status}</Badge>,
              formatDate(c.publish_date),
            ])}
            empty="Dự án chưa có bài đăng nào."
          />
        </section>
      ) : null}

      {tab === "chien-dich" ? (
        <section className="card">
          <h2 className="section-title">Chiến dịch của dự án</h2>
          <SimpleTable
            head={["Chiến dịch", "Trạng thái", "Đã chi", "Khách", "Chi phí mỗi khách"]}
            rows={all<{ id: string; name: string; status: string }>(
              "SELECT id, name, status FROM campaigns WHERE project_id = ? ORDER BY name", project.id,
            ).map((c) => {
              const totals = campaignTotals(c.id);
              const m = campaignMetrics(totals);
              return [
                <Link key="t" href={`/chien-dich/${c.id}`}>{c.name}</Link>,
                <Badge key="s" tone={statusTone(c.status)}>{CAMPAIGN_STATUS_LABELS[c.status] ?? c.status}</Badge>,
                formatMoney(totals.spend),
                String(totals.leads),
                m.costPerLead === null ? "—" : `${formatMetric(m.costPerLead)} đồng`,
              ];
            })}
            empty="Dự án chưa có chiến dịch nào."
          />
        </section>
      ) : null}

      {tab === "su-kien" ? (
        <section className="card">
          <h2 className="section-title">Sự kiện của dự án</h2>
          <SimpleTable
            head={["Sự kiện", "Trạng thái", "Ngày", "Địa điểm"]}
            rows={all<{ id: string; name: string; status: string; event_date: string | null; place: string }>(
              "SELECT id, name, status, event_date, place FROM events WHERE project_id = ? ORDER BY event_date",
              project.id,
            ).map((e) => [
              <Link key="t" href={`/su-kien/${e.id}`}>{e.name}</Link>,
              <Badge key="s" tone={statusTone(e.status)}>{EVENT_STATUS_LABELS[e.status] ?? e.status}</Badge>,
              formatDate(e.event_date),
              e.place,
            ])}
            empty="Dự án chưa có sự kiện nào."
          />
        </section>
      ) : null}

      {tab === "ngan-sach" ? (
        <div style={{ display: "grid", gap: 16 }}>
          <section className="card" id="ngan-sach">
            <h2 className="section-title">Ngân sách theo nhóm</h2>
            <p className="muted small">
              Nhóm quảng cáo số lấy từ số liệu chiến dịch theo ngày. Vàng khi đã chi từ 90%,
              đỏ khi vượt 100% kế hoạch.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Nhóm</th><th className="num">Kế hoạch</th><th className="num">Đã chi</th>
                  <th className="num">Còn lại</th><th className="num">Phần trăm</th><th style={{ width: 180 }}>Tiến độ</th>
                </tr>
              </thead>
              <tbody>
                {budget.map((b) => {
                  const state = budgetState(b.planned, b.spent);
                  const pct = b.planned ? (b.spent / b.planned) * 100 : b.spent ? 100 : 0;
                  return (
                    <tr key={b.grp}>
                      <td>{BUDGET_LABELS[b.grp]}</td>
                      <td className="num">{formatMoneyFull(b.planned)}</td>
                      <td className="num">{formatMoneyFull(b.spent)}</td>
                      <td className="num">{formatMoneyFull(b.planned - b.spent)}</td>
                      <td className="num">
                        <Badge tone={state === "danger" ? "danger" : state === "warn" ? "warn" : "ok"}>
                          {b.planned ? `${Math.round(pct)}%` : b.spent ? "Vượt" : "0%"}
                        </Badge>
                      </td>
                      <td><ProgressBar percent={pct} state={state} /></td>
                    </tr>
                  );
                })}
                <tr>
                  <td><strong>Tổng</strong></td>
                  <td className="num"><strong>{formatMoneyFull(totalPlanned)}</strong></td>
                  <td className="num"><strong>{formatMoneyFull(totalSpent)}</strong></td>
                  <td className="num"><strong>{formatMoneyFull(totalPlanned - totalSpent)}</strong></td>
                  <td className="num"><strong>{totalPlanned ? `${Math.round((totalSpent / totalPlanned) * 100)}%` : "—"}</strong></td>
                  <td />
                </tr>
              </tbody>
            </table>
            {can(user.role, "nganSach") ? (
              <form action={luuNganSach} style={{ marginTop: 20 }}>
                <Ve path={`${back}#ngan-sach`} />
                <input type="hidden" name="duAnId" value={project.id} />
                <h3 className="section-title">Nhập ngân sách kế hoạch (đồng)</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: 12 }}>
                  {budget.map((b) => (
                    <div className="field" key={b.grp}>
                      <label className="label" htmlFor={`keHoach_${b.grp}`}>{BUDGET_LABELS[b.grp]}</label>
                      <MoneyInput id={`keHoach_${b.grp}`} name={`keHoach_${b.grp}`}
                        defaultValue={b.planned} />
                    </div>
                  ))}
                </div>
                <button type="submit" className="btn btn-primary">Lưu ngân sách kế hoạch</button>
              </form>
            ) : null}
          </section>

          <section className="card">
            <h2 className="section-title">Chi phí đã ghi</h2>
            <SimpleTable
              head={["Ngày chi", "Nhóm", "Mô tả", "Số tiền", ""]}
              rows={all<{ id: string; spent_on: string; grp: string; description: string; amount: number }>(
                "SELECT id, spent_on, grp, description, amount FROM expenses WHERE project_id = ? ORDER BY spent_on DESC",
                project.id,
              ).map((e) => [
                formatDate(e.spent_on),
                BUDGET_LABELS[e.grp] ?? e.grp,
                e.description,
                formatMoneyFull(e.amount),
                can(user.role, "nganSach") ? (
                  <form key="x" action={xoaChiPhi}>
                    <Ve path={`${back}#ngan-sach`} />
                    <input type="hidden" name="chiPhiId" value={e.id} />
                    <button type="submit" className="btn btn-sm btn-danger" data-confirm="Xóa mục này? Hành động không hoàn tác được.">Xóa</button>
                  </form>
                ) : "",
              ])}
              empty="Chưa ghi khoản chi phí nào ngoài quảng cáo số."
            />
            {can(user.role, "nganSach") || can(user.role, "chiPhiSuKien") ? (
              <form action={themChiPhi} style={{ marginTop: 20 }}>
                <Ve path={`${back}#ngan-sach`} />
                <input type="hidden" name="duAnId" value={project.id} />
                <h3 className="section-title">Thêm chi phí</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: 12 }}>
                  <div className="field">
                    <label className="label" htmlFor="nhom">Nhóm ngân sách</label>
                    <select id="nhom" name="nhom" className="input" defaultValue="th">
                      {Object.entries(BUDGET_LABELS).filter(([g]) => g !== "qc").map(([g, l]) => (
                        <option key={g} value={g}>{l}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="soTien">Số tiền (đồng)</label>
                    <MoneyInput id="soTien" name="soTien" required placeholder="Ví dụ: 50000000 hoặc 50 triệu" />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="ngayChi">Ngày chi</label>
                    <input id="ngayChi" name="ngayChi" type="date" className="input" defaultValue={today} />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="doiTacId">Đối tác (nếu có)</label>
                    <select id="doiTacId" name="doiTacId" className="input" defaultValue="">
                      <option value="">Không gắn đối tác</option>
                      {all<{ id: string; name: string }>("SELECT id, name FROM partners WHERE active = 1 ORDER BY name")
                        .map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label className="label" htmlFor="moTaChi">Mô tả</label>
                  <input id="moTaChi" name="moTa" className="input" required />
                </div>
                <button type="submit" className="btn btn-primary">Thêm chi phí</button>
              </form>
            ) : null}
          </section>
        </div>
      ) : null}

      {tab === "bo-cong-cu" ? <KitTab projectId={project.id} back={`${back}#bo-cong-cu`} canEdit={can(user.role, "boCongCu")} /> : null}

      {tab === "to-trinh" ? (
        <section className="card">
          <h2 className="section-title">Tờ trình của dự án</h2>
          <SimpleTable
            head={["Số hiệu", "Tiêu đề", "Trạng thái", "Số tiền"]}
            rows={all<{ id: string; ref_no: string; title: string; status: string; amount: number }>(
              "SELECT id, ref_no, title, status, amount FROM proposals WHERE project_id = ? ORDER BY created_at DESC",
              project.id,
            ).map((p) => [
              p.ref_no,
              <Link key="t" href={`/to-trinh/${p.id}`}>{p.title}</Link>,
              <Badge key="s" tone={statusTone(p.status)}>{PROPOSAL_STATUS_LABELS[p.status] ?? p.status}</Badge>,
              formatMoney(p.amount),
            ])}
            empty="Dự án chưa có tờ trình nào."
          />
        </section>
      ) : null}

      {tab === "moodboard" ? (
        <section className="card">
          <h2 className="section-title">Moodboard của dự án</h2>
          <SimpleTable
            head={["Bảng", "Chủ bảng", "Số mục"]}
            rows={all<{ id: string; title: string; owner_id: string; c: number }>(
              `SELECT m.id, m.title, m.owner_id, COUNT(i.id) AS c FROM moodboards m
               LEFT JOIN moodboard_items i ON i.board_id = m.id
               WHERE m.project_id = ? GROUP BY m.id ORDER BY m.title`,
              project.id,
            ).map((b) => [
              <Link key="t" href={`/moodboard/${b.id}`}>{b.title}</Link>,
              userName(b.owner_id),
              String(b.c),
            ])}
            empty="Dự án chưa có bảng cảm hứng nào."
          />
        </section>
      ) : null}

      {tab === "doi-tac" ? (
        <section className="card">
          <h2 className="section-title">Đối tác của dự án</h2>
          <SimpleTable
            head={["Đối tác", "Công việc đảm nhận", "Trạng thái", "Giá báo", ""]}
            rows={all<{ id: string; partner_id: string; name: string; job: string; status: string; quote_amount: number }>(
              `SELECT pp.id, pp.partner_id, p.name, pp.job, pp.status, pp.quote_amount
               FROM project_partners pp JOIN partners p ON p.id = pp.partner_id
               WHERE pp.project_id = ? ORDER BY p.name`,
              project.id,
            ).map((r) => [
              <Link key="t" href={`/doi-tac/${r.partner_id}`}>{r.name}</Link>,
              r.job,
              <Badge key="s" tone={statusTone(r.status)}>{PARTNER_STATUS_LABELS[r.status] ?? r.status}</Badge>,
              formatMoney(r.quote_amount),
              can(user.role, "doiTac") ? (
                <form key="x" action={xoaGanDoiTac}>
                  <Ve path={back} />
                  <input type="hidden" name="ganId" value={r.id} />
                  <button type="submit" className="btn btn-sm btn-danger" data-confirm="Gỡ đối tác khỏi dự án này?">Gỡ</button>
                </form>
              ) : "",
            ])}
            empty="Dự án chưa gắn đối tác nào."
          />
          {can(user.role, "doiTac") ? (
            <form action={ganDoiTacVaoDuAn} style={{ marginTop: 20 }}>
              <Ve path={back} />
              <input type="hidden" name="duAnId" value={project.id} />
              <h3 className="section-title">Gắn đối tác vào dự án</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="doiTacGan">Đối tác</label>
                  <select id="doiTacGan" name="doiTacId" className="input">
                    {all<{ id: string; name: string }>("SELECT id, name FROM partners WHERE active = 1 ORDER BY name")
                      .map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="congViec">Công việc đảm nhận</label>
                  <input id="congViec" name="congViec" className="input" required />
                </div>
                <div className="field">
                  <label className="label" htmlFor="trangThaiGan">Trạng thái</label>
                  <select id="trangThaiGan" name="trangThai" className="input" defaultValue="dang">
                    {Object.entries(PARTNER_STATUS_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="giaBao">Giá báo (đồng)</label>
                  <MoneyInput id="giaBao" name="giaBao" placeholder="Ví dụ: 100 triệu" />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Gắn đối tác</button>
            </form>
          ) : null}
        </section>
      ) : null}
    </Shell>
  );
}

function SimpleTable({
  head, rows, empty,
}: {
  head: string[];
  rows: Array<Array<React.ReactNode>>;
  empty: string;
}) {
  if (rows.length === 0) return <p className="muted">{empty}</p>;
  return (
    <div style={{ overflowX: "auto" }}>
      <table>
        <thead>
          <tr>{head.map((h) => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function KitTab({ projectId, back, canEdit }: { projectId: string; back: string; canEdit: boolean }) {
  const items = all<{ id: string; label: string; done: number; done_by: string | null; note: string }>(
    "SELECT id, label, done, done_by, note FROM kit_items WHERE project_id = ? ORDER BY sort",
    projectId,
  );
  const doneCount = items.filter((i) => i.done).length;
  return (
    <section className="card" id="bo-cong-cu">
      <h2 className="section-title">Bộ công cụ bán hàng</h2>
      <p className="muted">
        Đã xong {doneCount} trên {items.length} mục.
      </p>
      <ProgressBar percent={items.length ? (doneCount / items.length) * 100 : 0} />
      <table style={{ marginTop: 12 }}>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td style={{ width: 40 }}>{item.done ? <Badge tone="ok">Xong</Badge> : <Badge tone="muted">Chưa</Badge>}</td>
              <td>
                {item.label}
                {item.done_by ? <div className="small muted">Người đánh dấu: {userName(item.done_by)}</div> : null}
                {item.note ? <div className="small muted">{item.note}</div> : null}
              </td>
              <td style={{ width: 320 }}>
                {canEdit ? (
                  <div style={{ display: "flex", gap: 6 }}>
                    <form action={tichBoCongCu} style={{ display: "flex", gap: 6 }}>
                      <Ve path={back} />
                      <input type="hidden" name="mucId" value={item.id} />
                      <input name="ghiChu" className="input" placeholder="Ghi chú" defaultValue={item.note} style={{ width: 160 }} />
                      <button type="submit" className="btn btn-sm">
                        {item.done ? "Bỏ đánh dấu" : "Đánh dấu xong"}
                      </button>
                    </form>
                    <form action={xoaMucBoCongCu}>
                      <Ve path={back} />
                      <input type="hidden" name="mucId" value={item.id} />
                      <button type="submit" className="btn btn-sm btn-danger" data-confirm="Xóa mục này? Hành động không hoàn tác được.">Xóa</button>
                    </form>
                  </div>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {canEdit ? (
        <form action={themMucBoCongCu} style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Ve path={back} />
          <input type="hidden" name="duAnId" value={projectId} />
          <input name="tenMuc" className="input" placeholder="Tên mục riêng của dự án" required style={{ maxWidth: 360 }} />
          <button type="submit" className="btn">Thêm mục</button>
        </form>
      ) : (
        <p className="muted small">Chỉ trưởng phòng và marketing tổng hợp mới tích được bộ công cụ bán hàng.</p>
      )}
    </section>
  );
}
