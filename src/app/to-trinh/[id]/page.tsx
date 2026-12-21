import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, one, catalog, catalogLabel } from "@/lib/db";
import { PROPOSAL_STATUS_LABELS, formatMoneyFull, formatDateTime } from "@/lib/domain";
import { suaToTrinh, chuyenTrangThaiToTrinh, binhLuan } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve } from "@/components/ui";
import { projectOptions, projectName, userName, type SearchParams } from "@/lib/queries";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function ChiTietToTrinhPage({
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
    id: string; project_id: string | null; kind_code: string; ref_no: string;
    title: string; summary: string; body: string; amount: number; status: string;
    author_id: string; submitted_at: string | null; sent_up_at: string | null;
    decided_at: string | null; decision_note: string; created_at: string;
  }>("SELECT * FROM proposals WHERE id = ?", id);
  if (!item) notFound();
  const back = `/to-trinh/${id}`;
  const isAuthor = item.author_id === user.id;
  const isTp = user.role === "truongphong";
  const canEdit =
    item.status !== "da_duyet" && item.status !== "da_trinh" &&
    (isTp || (isAuthor && (item.status === "soan" || item.status === "khong_duyet")));
  const comments = all<{ id: string; author_id: string; body: string; created_at: string }>(
    "SELECT id, author_id, body, created_at FROM comments WHERE entity_type = 'proposal' AND entity_id = ? ORDER BY created_at",
    id,
  );

  return (
    <Shell user={user} active="/to-trinh">
      <PageHeader
        title={`${item.ref_no} · ${item.title}`}
        subtitle={`${catalogLabel("proposal_kind", item.kind_code)} · ${projectName(item.project_id)} · người soạn ${userName(item.author_id)}`}
      >
        <Badge tone={statusTone(item.status)}>{PROPOSAL_STATUS_LABELS[item.status] ?? item.status}</Badge>
        <Link className="btn" href={`/to-trinh/${id}/in`}>Trang in tờ trình</Link>
        <Link className="btn" href="/to-trinh">Về danh sách</Link>
      </PageHeader>
      <Flash searchParams={query} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(380px, 100%), 1fr))", gap: 16 }}>
        <section className="card">
          <h2 className="section-title">Nội dung tờ trình</h2>
          <table>
            <tbody>
              <tr><td className="muted">Số tiền đề xuất</td><td>{formatMoneyFull(item.amount)}</td></tr>
              <tr><td className="muted">Gửi trưởng phòng</td><td>{formatDateTime(item.submitted_at)}</td></tr>
              <tr><td className="muted">Đã trình lên cấp trên</td><td>{formatDateTime(item.sent_up_at)}</td></tr>
              <tr><td className="muted">Ngày có kết quả</td><td>{formatDateTime(item.decided_at)}</td></tr>
              {item.decision_note ? (
                <tr><td className="muted">Ghi chú kết quả</td><td>{item.decision_note}</td></tr>
              ) : null}
            </tbody>
          </table>
          <h3 className="section-title" style={{ marginTop: 16 }}>Tóm tắt</h3>
          <p style={{ whiteSpace: "pre-wrap" }}>{item.summary || "Chưa có tóm tắt."}</p>
          <h3 className="section-title">Nội dung chi tiết</h3>
          <p style={{ whiteSpace: "pre-wrap" }}>{item.body || "Chưa soạn nội dung chi tiết."}</p>

          <h2 className="section-title" style={{ marginTop: 24 }}>Luồng tờ trình</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {item.status === "soan" && isAuthor && isTp ? (
              <MoveForm id={id} to="da_trinh" label="Trình lên cấp trên" back={back} primary />
            ) : null}
            {item.status === "soan" && isAuthor && !isTp ? (
              <MoveForm id={id} to="cho_truong_phong" label="Gửi trưởng phòng" back={back} primary />
            ) : null}
            {item.status === "cho_truong_phong" && isAuthor && !isTp ? (
              <MoveForm id={id} to="soan" label="Rút lại để sửa" back={back} />
            ) : null}
            {item.status === "khong_duyet" && (isAuthor || isTp) ? (
              <MoveForm id={id} to="soan" label="Soạn lại" back={back} primary />
            ) : null}
            {isTp && item.status === "cho_truong_phong" ? (
              <>
                <MoveForm id={id} to="da_trinh" label="Đã trình lên cấp trên" back={back} />
                <MoveForm id={id} to="soan" label="Trả lại người soạn" back={back} />
              </>
            ) : null}
            {isTp && (item.status === "cho_truong_phong" || item.status === "da_trinh") ? (
              <>
                <details className="create-box">
                  <summary className="btn btn-primary">Ghi kết quả được duyệt</summary>
                  <form action={chuyenTrangThaiToTrinh} className="card" style={{ marginTop: 8, width: 340 }}>
                    <Ve path={back} />
                    <input type="hidden" name="toTrinhId" value={id} />
                    <input type="hidden" name="trangThaiMoi" value="da_duyet" />
                    <div className="field">
                      <label className="label">Ghi chú kết quả</label>
                      <textarea name="ghiChuKetQua" rows={2} className="input" />
                    </div>
                    <button type="submit" className="btn btn-primary">Được duyệt</button>
                  </form>
                </details>
                <details className="create-box">
                  <summary className="btn btn-danger">Ghi kết quả không duyệt</summary>
                  <form action={chuyenTrangThaiToTrinh} className="card" style={{ marginTop: 8, width: 340 }}>
                    <Ve path={back} />
                    <input type="hidden" name="toTrinhId" value={id} />
                    <input type="hidden" name="trangThaiMoi" value="khong_duyet" />
                    <div className="field">
                      <label className="label">Ghi chú lý do (bắt buộc)</label>
                      <textarea name="ghiChuKetQua" required rows={2} className="input" />
                    </div>
                    <button type="submit" className="btn btn-danger">Không duyệt</button>
                  </form>
                </details>
              </>
            ) : null}
            {item.status === "da_duyet" ? (
              <span className="muted">Tờ trình đã được duyệt là trạng thái cuối.</span>
            ) : null}
          </div>
          {item.kind_code === "kehoach" ? (
            <p className="small muted">
              Đây là tờ trình loại Kế hoạch: khi được duyệt, dự án sẽ chuyển sang
              trạng thái đã duyệt kế hoạch; khi không duyệt, dự án quay về đang soạn.
            </p>
          ) : null}
        </section>

        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          {canEdit ? (
            <form action={suaToTrinh} className="card">
              <Ve path={back} />
              <input type="hidden" name="toTrinhId" value={id} />
              <h2 className="section-title">Sửa tờ trình</h2>
              <div className="field">
                <label className="label" htmlFor="tieuDe">Tiêu đề</label>
                <input id="tieuDe" name="tieuDe" className="input" defaultValue={item.title} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="loai">Loại</label>
                  <select id="loai" name="loai" className="input" defaultValue={item.kind_code}>
                    {catalog("proposal_kind").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="duAnId">Dự án</label>
                  <select id="duAnId" name="duAnId" className="input" defaultValue={item.project_id ?? ""}>
                    <option value="">Không gắn dự án</option>
                    {projectOptions().map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="soTien">Số tiền đề xuất (đồng)</label>
                <MoneyInput id="soTien" name="soTien" defaultValue={item.amount} />
              </div>
              <div className="field">
                <label className="label" htmlFor="tomTat">Tóm tắt</label>
                <textarea id="tomTat" name="tomTat" rows={2} className="input" defaultValue={item.summary} />
              </div>
              <div className="field">
                <label className="label" htmlFor="noiDung">Nội dung</label>
                <textarea id="noiDung" name="noiDung" rows={7} className="input" defaultValue={item.body} />
              </div>
              <button type="submit" className="btn btn-primary">Lưu tờ trình</button>
            </form>
          ) : null}

          <section className="card">
            <h2 className="section-title">Bình luận ({comments.length})</h2>
            {comments.map((c) => (
              <article key={c.id} style={{ borderLeft: "3px solid var(--accent-soft)", paddingLeft: 12, marginBottom: 12 }}>
                <div className="small"><strong>{userName(c.author_id)}</strong>{" "}
                  <span className="muted">· {formatDateTime(c.created_at)}</span></div>
                <p style={{ margin: "4px 0", whiteSpace: "pre-wrap" }}>{c.body}</p>
              </article>
            ))}
            <form action={binhLuan}>
              <Ve path={back} />
              <input type="hidden" name="loaiDoiTuong" value="proposal" />
              <input type="hidden" name="doiTuongId" value={id} />
              <div className="field">
                <label className="label" htmlFor="binhLuanTt">Thêm bình luận</label>
                <textarea id="binhLuanTt" name="noiDung" required rows={2} className="input" />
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
    <form action={chuyenTrangThaiToTrinh}>
      <Ve path={back} />
      <input type="hidden" name="toTrinhId" value={id} />
      <input type="hidden" name="trangThaiMoi" value={to} />
      <button type="submit" className={primary ? "btn btn-primary" : "btn"}>{label}</button>
    </form>
  );
}
