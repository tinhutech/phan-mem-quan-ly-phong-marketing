import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, one } from "@/lib/db";
import {
  EVENT_STATUS_LABELS, ROLE_LABELS, can, formatDate, formatMoney, formatMoneyFull,
  todayIso,
} from "@/lib/domain";
import {
  doiTrangThaiSuKien, themMucChuanBi, tichMucChuanBi, xoaMucChuanBi,
  themChiPhi, binhLuan,
} from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve, ProgressBar } from "@/components/ui";
import { userName, projectName, type SearchParams } from "@/lib/queries";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function ChiTietSuKienPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const event = one<{
    id: string; name: string; project_id: string | null; event_date: string | null;
    start_time: string; place: string; guests_expected: number; guests_actual: number | null;
    budget: number; status: string; owner_id: string | null; note: string; cancel_reason: string;
  }>("SELECT * FROM events WHERE id = ?", id);
  if (!event) notFound();
  const back = `/su-kien/${id}`;
  const canEdit = can(user.role, "suKien");
  const checklist = all<{
    id: string; label: string; done: number; assignee_role: string;
    due_date: string | null; done_by: string | null;
  }>(
    "SELECT id, label, done, assignee_role, due_date, done_by FROM event_checklist WHERE event_id = ? ORDER BY sort",
    id,
  );
  const doneCount = checklist.filter((c) => c.done).length;
  const expenses = all<{ id: string; spent_on: string; description: string; amount: number }>(
    "SELECT id, spent_on, description, amount FROM expenses WHERE event_id = ? ORDER BY spent_on",
    id,
  );
  const spent = expenses.reduce((a, e) => a + e.amount, 0);
  const comments = all<{ id: string; author_id: string; body: string; created_at: string }>(
    "SELECT id, author_id, body, created_at FROM comments WHERE entity_type = 'event' AND entity_id = ? ORDER BY created_at",
    id,
  );

  return (
    <Shell user={user} active="/su-kien">
      <PageHeader
        title={event.name}
        subtitle={`${projectName(event.project_id)} · ${formatDate(event.event_date)} ${event.start_time} · ${event.place || "Chưa ghi địa điểm"} · phụ trách ${userName(event.owner_id)}`}
      >
        <Badge tone={statusTone(event.status)}>{EVENT_STATUS_LABELS[event.status] ?? event.status}</Badge>
        <Link className="btn" href="/su-kien">Về danh sách sự kiện</Link>
      </PageHeader>
      <Flash searchParams={query} />
      {event.status === "huy" && event.cancel_reason ? (
        <div className="card" style={{ borderColor: "var(--danger)", background: "var(--danger-soft)", color: "var(--danger)", marginBottom: 16 }}>
          Sự kiện đã hủy. Lý do: {event.cancel_reason}
        </div>
      ) : null}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(380px, 100%), 1fr))", gap: 16 }}>
        <section className="card" id="chuan-bi">
          <h2 className="section-title">Danh sách chuẩn bị ({doneCount}/{checklist.length})</h2>
          <ProgressBar percent={checklist.length ? (doneCount / checklist.length) * 100 : 0} />
          <table style={{ marginTop: 8 }}>
            <tbody>
              {checklist.map((c) => (
                <tr key={c.id}>
                  <td style={{ width: 44 }}>
                    {c.done ? <Badge tone="ok">Xong</Badge> : <Badge tone="muted">Chưa</Badge>}
                  </td>
                  <td>
                    {c.label}
                    <div className="small muted">
                      {ROLE_LABELS[c.assignee_role] ?? c.assignee_role}
                      {c.due_date ? ` · hạn ${formatDate(c.due_date)}` : ""}
                      {c.done_by ? ` · xong bởi ${userName(c.done_by)}` : ""}
                    </div>
                  </td>
                  <td style={{ width: 190 }}>
                    {canEdit ? (
                      <div style={{ display: "flex", gap: 6 }}>
                        <form action={tichMucChuanBi}>
                          <Ve path={`${back}#chuan-bi`} />
                          <input type="hidden" name="mucId" value={c.id} />
                          <button type="submit" className="btn btn-sm">
                            {c.done ? "Bỏ đánh dấu" : "Đánh dấu xong"}
                          </button>
                        </form>
                        <form action={xoaMucChuanBi}>
                          <Ve path={`${back}#chuan-bi`} />
                          <input type="hidden" name="mucId" value={c.id} />
                          <button type="submit" className="btn btn-sm btn-danger" data-confirm="Xóa mục chuẩn bị này?">Xóa</button>
                        </form>
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {canEdit ? (
            <form action={themMucChuanBi} style={{ marginTop: 16 }}>
              <Ve path={`${back}#chuan-bi`} />
              <input type="hidden" name="suKienId" value={id} />
              <h3 className="section-title">Thêm mục chuẩn bị</h3>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="tenMuc">Tên mục</label>
                  <input id="tenMuc" name="tenMuc" required className="input" />
                </div>
                <div className="field">
                  <label className="label" htmlFor="vaiTroMuc">Vị trí phụ trách</label>
                  <select id="vaiTroMuc" name="vaiTro" className="input" defaultValue="sukien">
                    {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="hanMuc">Hạn</label>
                  <input id="hanMuc" name="han" type="date" className="input" defaultValue={event.event_date ?? todayIso()} />
                </div>
              </div>
              <button type="submit" className="btn">Thêm mục</button>
            </form>
          ) : null}
        </section>

        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section className="card">
            <h2 className="section-title">Ngân sách và chi thực tế</h2>
            <p style={{ marginTop: 0 }}>
              Ngân sách {formatMoney(event.budget)}, đã chi {formatMoney(spent)},
              còn lại {formatMoney(event.budget - spent)}.
              Khách dự kiến {event.guests_expected}
              {event.guests_actual !== null ? `, thực tế ${event.guests_actual}` : ""}.
            </p>
            <ProgressBar
              percent={event.budget ? (spent / event.budget) * 100 : 0}
              state={spent > event.budget ? "danger" : spent >= event.budget * 0.9 ? "warn" : "ok"}
            />
            <table style={{ marginTop: 12 }}>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id}>
                    <td>{formatDate(e.spent_on)}</td>
                    <td>{e.description}</td>
                    <td className="num">{formatMoneyFull(e.amount)}</td>
                  </tr>
                ))}
                {expenses.length === 0 ? (
                  <tr><td colSpan={3} className="muted">Chưa ghi chi phí sự kiện nào.</td></tr>
                ) : null}
              </tbody>
            </table>
            {event.project_id && (canEdit || can(user.role, "nganSach")) ? (
              <form action={themChiPhi} style={{ marginTop: 16 }}>
                <Ve path={back} />
                <input type="hidden" name="duAnId" value={event.project_id} />
                <input type="hidden" name="suKienId" value={id} />
                <input type="hidden" name="nhom" value="sk" />
                <h3 className="section-title">Thêm chi phí sự kiện</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="field">
                    <label className="label" htmlFor="soTienSk">Số tiền (đồng)</label>
                    <MoneyInput id="soTienSk" name="soTien" required placeholder="Ví dụ: 40 triệu" />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="ngayChiSk">Ngày chi</label>
                    <input id="ngayChiSk" name="ngayChi" type="date" className="input" defaultValue={todayIso()} />
                  </div>
                </div>
                <div className="field">
                  <label className="label" htmlFor="moTaSk">Mô tả</label>
                  <input id="moTaSk" name="moTa" className="input" required />
                </div>
                <button type="submit" className="btn btn-primary">Thêm chi phí</button>
              </form>
            ) : null}
          </section>

          {canEdit ? (
            <section className="card">
              <h2 className="section-title">Trạng thái sự kiện</h2>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {event.status === "chuanbi" ? (
                  <StatusForm id={id} to="dien" label="Bắt đầu diễn ra" back={back} />
                ) : null}
                {event.status === "dien" || event.status === "chuanbi" ? (
                  <details className="create-box">
                    <summary className="btn btn-primary">Đã tổ chức xong</summary>
                    <form action={doiTrangThaiSuKien} className="card" style={{ marginTop: 8, width: 340 }}>
                      <Ve path={back} />
                      <input type="hidden" name="suKienId" value={id} />
                      <input type="hidden" name="trangThaiMoi" value="xong" />
                      <div className="field">
                        <label className="label">Số khách thực tế</label>
                        <input name="khachThucTe" type="number" min={0} className="input" />
                      </div>
                      <div className="field">
                        <label className="label">Ghi chú tổng kết</label>
                        <textarea name="ghiChuTongKet" rows={2} className="input" defaultValue={event.note} />
                      </div>
                      <button type="submit" className="btn btn-primary">Xác nhận đã tổ chức</button>
                    </form>
                  </details>
                ) : null}
                {event.status !== "huy" && event.status !== "xong" ? (
                  <details className="create-box">
                    <summary className="btn btn-danger">Hủy sự kiện</summary>
                    <form action={doiTrangThaiSuKien} className="card" style={{ marginTop: 8, width: 340 }}>
                      <Ve path={back} />
                      <input type="hidden" name="suKienId" value={id} />
                      <input type="hidden" name="trangThaiMoi" value="huy" />
                      <div className="field">
                        <label className="label">Lý do hủy (bắt buộc)</label>
                        <textarea name="lyDo" required rows={2} className="input" />
                      </div>
                      <button type="submit" className="btn btn-danger">Hủy và thông báo cả phòng</button>
                    </form>
                  </details>
                ) : null}
              </div>
              {event.note ? <p className="muted">{event.note}</p> : null}
            </section>
          ) : null}

          <section className="card" id="binh-luan">
            <h2 className="section-title">Bình luận ({comments.length})</h2>
            {comments.map((c) => (
              <article key={c.id} style={{ borderLeft: "3px solid var(--accent-soft)", paddingLeft: 12, marginBottom: 12 }}>
                <div className="small"><strong>{userName(c.author_id)}</strong></div>
                <p style={{ margin: "4px 0", whiteSpace: "pre-wrap" }}>{c.body}</p>
              </article>
            ))}
            <form action={binhLuan}>
              <Ve path={`${back}#binh-luan`} />
              <input type="hidden" name="loaiDoiTuong" value="event" />
              <input type="hidden" name="doiTuongId" value={id} />
              <div className="field">
                <label className="label" htmlFor="binhLuanSk">Thêm bình luận</label>
                <textarea id="binhLuanSk" name="noiDung" required rows={2} className="input" />
              </div>
              <button type="submit" className="btn">Gửi bình luận</button>
            </form>
          </section>
        </div>
      </div>
    </Shell>
  );
}

function StatusForm({ id, to, label, back }: { id: string; to: string; label: string; back: string }) {
  return (
    <form action={doiTrangThaiSuKien}>
      <Ve path={back} />
      <input type="hidden" name="suKienId" value={id} />
      <input type="hidden" name="trangThaiMoi" value={to} />
      <button type="submit" className="btn">{label}</button>
    </form>
  );
}
