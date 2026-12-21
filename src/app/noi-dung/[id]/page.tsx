import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, one, catalog, catalogLabel } from "@/lib/db";
import { CONTENT_STATUS_LABELS, formatDate, formatDateTime, addDays, todayIso } from "@/lib/domain";
import {
  suaBai, tichSoatQuyDinh, chuyenTrangThaiBai, nhanBanBai, taoYeuCauTuBai, binhLuan,
} from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve, ProgressBar } from "@/components/ui";
import { userName, projectName, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ChiTietBaiPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const item = one<{
    id: string; title: string; project_id: string | null; kind_code: string;
    channel_code: string; publish_date: string | null; owner_id: string | null;
    status: string; policy_checked: number; brief: string; body: string;
    external_url: string; moodboard_id: string | null; task_id: string | null;
    created_by: string; published_at: string | null;
  }>("SELECT * FROM content_items WHERE id = ?", id);
  if (!item) notFound();
  const back = `/noi-dung/${id}`;
  const checks = catalog("policy_check").map((c) => {
    const row = one<{ checked: number; checked_by: string | null }>(
      "SELECT checked, checked_by FROM content_checks WHERE content_id = ? AND code = ?",
      id, c.code,
    );
    return { ...c, checked: Boolean(row?.checked), checkedBy: row?.checked_by ?? null };
  });
  const checkedCount = checks.filter((c) => c.checked).length;
  const isOwner = item.owner_id === user.id || item.created_by === user.id;
  const canEdit = user.role === "truongphong" || isOwner;
  const comments = all<{ id: string; author_id: string; body: string; created_at: string }>(
    "SELECT id, author_id, body, created_at FROM comments WHERE entity_type = 'content' AND entity_id = ? ORDER BY created_at",
    id,
  );
  const board = item.moodboard_id
    ? one<{ id: string; title: string }>("SELECT id, title FROM moodboards WHERE id = ?", item.moodboard_id)
    : undefined;

  return (
    <Shell user={user} active="/noi-dung">
      <PageHeader
        title={item.title}
        subtitle={`${projectName(item.project_id)} · ${catalogLabel("content_kind", item.kind_code)} · ${catalogLabel("channel", item.channel_code)} · đăng ${formatDate(item.publish_date)}`}
      >
        <Badge tone={statusTone(item.status)}>{CONTENT_STATUS_LABELS[item.status] ?? item.status}</Badge>
        {item.policy_checked ? <Badge tone="ok">Đã soát đủ quy định</Badge> : <Badge tone="warn">Chưa soát đủ quy định</Badge>}
        <Link className="btn" href="/noi-dung">Về lịch nội dung</Link>
      </PageHeader>
      <Flash searchParams={query} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(380px, 100%), 1fr))", gap: 16 }}>
        <section className="card" id="soat-quy-dinh">
          <h2 className="section-title">Danh sách soát quy định ({checkedCount}/5)</h2>
          <ProgressBar percent={(checkedCount / 5) * 100} />
          <p className="small muted">
            Tích đủ 5 mục mới gửi duyệt được. Chặn này áp dụng cả ở máy chủ,
            không chỉ ẩn nút. Bỏ tích khi bài đang chờ duyệt hoặc đã đăng sẽ đưa bài về Đang làm.
          </p>
          <table>
            <tbody>
              {checks.map((c) => (
                <tr key={c.code}>
                  <td style={{ width: 44 }}>
                    {c.checked ? <Badge tone="ok">Đã soát</Badge> : <Badge tone="muted">Chưa</Badge>}
                  </td>
                  <td>
                    {c.label}
                    {c.checkedBy ? <div className="small muted">Người soát: {userName(c.checkedBy)}</div> : null}
                  </td>
                  <td style={{ width: 130 }}>
                    {canEdit ? (
                      <form action={tichSoatQuyDinh}>
                        <Ve path={`${back}#soat-quy-dinh`} />
                        <input type="hidden" name="baiId" value={id} />
                        <input type="hidden" name="maMuc" value={c.code} />
                        <button type="submit" className="btn btn-sm">
                          {c.checked ? "Bỏ tích" : "Tích đã soát"}
                        </button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className="section-title" style={{ marginTop: 24 }}>Chuyển trạng thái bài</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {item.status === "de_xuat" && user.role === "truongphong" ? (
              <>
                <MoveForm id={id} to="y" label="Duyệt giao bài" back={back} primary />
                <details className="create-box">
                  <summary className="btn btn-danger">Từ chối</summary>
                  <form action={chuyenTrangThaiBai} className="card" style={{ marginTop: 8, width: 320 }}>
                    <Ve path={back} />
                    <input type="hidden" name="baiId" value={id} />
                    <input type="hidden" name="trangThaiMoi" value="huy" />
                    <div className="field">
                      <label className="label">Lý do từ chối (bắt buộc)</label>
                      <textarea name="lyDo" required rows={2} className="input" />
                    </div>
                    <button type="submit" className="btn btn-danger">Từ chối đề xuất</button>
                  </form>
                </details>
              </>
            ) : null}
            {item.status === "de_xuat" && item.created_by === user.id && user.role !== "truongphong" ? (
              <MoveForm id={id} to="huy" label="Rút đề xuất" back={back} />
            ) : null}
            {item.status === "y" && canEdit ? (
              <MoveForm id={id} to="lam" label="Bắt đầu làm" back={back} />
            ) : null}
            {item.status === "lam" && canEdit ? (
              item.policy_checked ? (
                <MoveForm id={id} to="duyet" label="Gửi duyệt" back={back} primary />
              ) : (
                <span className="muted">Chưa soát đủ quy định nên chưa có nút Gửi duyệt.</span>
              )
            ) : null}
            {item.status === "duyet" && isOwner && user.role !== "truongphong" ? (
              <MoveForm id={id} to="lam" label="Rút lại" back={back} />
            ) : null}
            {item.status === "duyet" && user.role === "truongphong" ? (
              <>
                <form action={chuyenTrangThaiBai} style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <Ve path={back} />
                  <input type="hidden" name="baiId" value={id} />
                  <input type="hidden" name="trangThaiMoi" value="dang" />
                  <input name="lienKetBai" className="input" style={{ width: 260 }}
                    placeholder="Liên kết bài đã đăng (nếu có)" defaultValue={item.external_url} />
                  <button type="submit" className="btn btn-primary">Duyệt và đăng</button>
                </form>
                <details className="create-box">
                  <summary className="btn btn-danger">Trả lại bài</summary>
                  <form action={chuyenTrangThaiBai} className="card" style={{ marginTop: 8, width: 320 }}>
                    <Ve path={back} />
                    <input type="hidden" name="baiId" value={id} />
                    <input type="hidden" name="trangThaiMoi" value="lam" />
                    <div className="field">
                      <label className="label">Lý do trả lại (bắt buộc)</label>
                      <textarea name="lyDo" required rows={2} className="input" />
                    </div>
                    <button type="submit" className="btn btn-danger">Trả lại</button>
                  </form>
                </details>
              </>
            ) : null}
            {item.status === "dang" && user.role === "truongphong" ? (
              <MoveForm id={id} to="lam" label="Gỡ về làm lại" back={back} />
            ) : null}
          </div>
          {item.published_at ? (
            <p className="small muted">Đã đăng lúc {formatDateTime(item.published_at)}.
              {item.external_url ? <> Liên kết: <a href={item.external_url} target="_blank" rel="noreferrer">{item.external_url}</a></> : null}
            </p>
          ) : null}
          {board ? <p>Moodboard gắn kèm: <Link href={`/moodboard/${board.id}`}>{board.title}</Link></p> : null}
          {item.task_id ? <p>Việc liên quan: <Link href={`/viec/${item.task_id}`}>Mở công việc đã tạo từ bài này</Link></p> : null}

          <h2 className="section-title" style={{ marginTop: 24 }}>Thao tác khác</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <form action={taoYeuCauTuBai}>
              <Ve path={back} />
              <input type="hidden" name="baiId" value={id} />
              <input type="hidden" name="vaiTroNhan" value="thietke" />
              <button type="submit" className="btn">Tạo yêu cầu thiết kế</button>
            </form>
            <form action={taoYeuCauTuBai}>
              <Ve path={back} />
              <input type="hidden" name="baiId" value={id} />
              <input type="hidden" name="vaiTroNhan" value="dungphim" />
              <button type="submit" className="btn">Tạo yêu cầu dựng phim</button>
            </form>
            <form action={nhanBanBai} style={{ display: "flex", gap: 6 }}>
              <Ve path={back} />
              <input type="hidden" name="baiId" value={id} />
              <input type="date" name="ngayDangMoi" className="input" style={{ width: 170 }}
                defaultValue={addDays(todayIso(), 7)} aria-label="Ngày đăng của bản sao" />
              <button type="submit" className="btn">Nhân bản bài</button>
            </form>
          </div>
        </section>

        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          {canEdit ? (
            <form action={suaBai} className="card">
              <Ve path={back} />
              <input type="hidden" name="baiId" value={id} />
              <h2 className="section-title">Sửa bài đăng</h2>
              <div className="field">
                <label className="label" htmlFor="tieuDe">Tiêu đề</label>
                <input id="tieuDe" name="tieuDe" className="input" defaultValue={item.title} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="dangBai">Dạng bài</label>
                  <select id="dangBai" name="dangBai" className="input" defaultValue={item.kind_code}>
                    {catalog("content_kind").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="kenh">Kênh</label>
                  <select id="kenh" name="kenh" className="input" defaultValue={item.channel_code}>
                    {catalog("channel").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="ngayDang">Ngày đăng</label>
                  <input id="ngayDang" name="ngayDang" type="date" className="input" defaultValue={item.publish_date ?? ""} />
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="yeuCau">Yêu cầu công việc</label>
                <textarea id="yeuCau" name="yeuCau" rows={2} className="input" defaultValue={item.brief} />
              </div>
              <div className="field">
                <label className="label" htmlFor="noiDungBai">
                  Nội dung bài ({item.body.length} ký tự)
                </label>
                <textarea id="noiDungBai" name="noiDungBai" rows={6} className="input" defaultValue={item.body} />
              </div>
              <div className="field">
                <label className="label" htmlFor="lienKetBai">Liên kết bài đã đăng</label>
                <input id="lienKetBai" name="lienKetBai" className="input" defaultValue={item.external_url} />
              </div>
              <button type="submit" className="btn btn-primary">Lưu bài</button>
            </form>
          ) : (
            <section className="card">
              <h2 className="section-title">Nội dung bài</h2>
              <p style={{ whiteSpace: "pre-wrap" }}>{item.body || "Chưa soạn nội dung."}</p>
            </section>
          )}

          <section className="card" id="binh-luan">
            <h2 className="section-title">Bình luận ({comments.length})</h2>
            {comments.map((c) => (
              <article key={c.id} style={{ borderLeft: "3px solid var(--accent-soft)", paddingLeft: 12, marginBottom: 12 }}>
                <div className="small"><strong>{userName(c.author_id)}</strong>{" "}
                  <span className="muted">· {formatDateTime(c.created_at)}</span></div>
                <p style={{ margin: "4px 0", whiteSpace: "pre-wrap" }}>{c.body}</p>
              </article>
            ))}
            <form action={binhLuan}>
              <Ve path={`${back}#binh-luan`} />
              <input type="hidden" name="loaiDoiTuong" value="content" />
              <input type="hidden" name="doiTuongId" value={id} />
              <div className="field">
                <label className="label" htmlFor="binhLuanBai">Thêm bình luận</label>
                <textarea id="binhLuanBai" name="noiDung" required rows={2} className="input" />
              </div>
              <button type="submit" className="btn">Gửi bình luận</button>
            </form>
          </section>
        </div>
      </div>
    </Shell>
  );
}

function MoveForm({
  id, to, label, back, primary,
}: {
  id: string; to: string; label: string; back: string; primary?: boolean;
}) {
  return (
    <form action={chuyenTrangThaiBai}>
      <Ve path={back} />
      <input type="hidden" name="baiId" value={id} />
      <input type="hidden" name="trangThaiMoi" value={to} />
      <button type="submit" className={primary ? "btn btn-primary" : "btn"}>{label}</button>
    </form>
  );
}
