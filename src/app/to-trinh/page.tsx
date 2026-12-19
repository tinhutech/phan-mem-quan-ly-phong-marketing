import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, catalog, catalogLabel } from "@/lib/db";
import { PROPOSAL_STATUS_LABELS, formatMoney, formatDate } from "@/lib/domain";
import { taoToTrinh } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve, EmptyState } from "@/components/ui";
import { sp, projectOptions, projectName, userName, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ToTrinhPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const fProject = sp(params, "duAn");
  const fKind = sp(params, "loai");
  const fStatus = sp(params, "trangThai");
  const mine = sp(params, "cuaToi") === "1";
  const waitingMe = sp(params, "choToi") === "1";
  let proposals = all<{
    id: string; ref_no: string; title: string; project_id: string | null;
    kind_code: string; amount: number; status: string; author_id: string;
    created_at: string;
  }>(
    `SELECT id, ref_no, title, project_id, kind_code, amount, status, author_id, created_at
     FROM proposals
     WHERE (? = '' OR project_id = ?) AND (? = '' OR kind_code = ?) AND (? = '' OR status = ?)
     ORDER BY created_at DESC`,
    fProject, fProject, fKind, fKind, fStatus, fStatus,
  );
  if (mine) proposals = proposals.filter((p) => p.author_id === user.id);
  if (waitingMe) {
    proposals = proposals.filter((p) =>
      user.role === "truongphong"
        ? p.status === "cho_truong_phong" || p.status === "da_trinh"
        : p.author_id === user.id && p.status === "khong_duyet",
    );
  }
  const projects = projectOptions();

  return (
    <Shell user={user} active="/to-trinh">
      <PageHeader
        title="Tờ trình"
        subtitle="Số hiệu tự sinh dạng TT-năm-số thứ tự. Tờ trình kế hoạch được duyệt sẽ chuyển dự án sang đã duyệt kế hoạch."
      >
        <Link className="btn" href="/to-trinh?cuaToi=1">Tờ trình của tôi</Link>
        <Link className="btn" href="/to-trinh?choToi=1">Đang chờ tôi</Link>
        <details className="create-box">
          <summary className="btn btn-primary">Soạn tờ trình</summary>
          <form action={taoToTrinh} className="card" style={{ marginTop: 12, width: 520, maxWidth: "92vw" }}>
            <Ve path="/to-trinh" />
            <div className="field">
              <label className="label" htmlFor="tieuDe">Tiêu đề tờ trình</label>
              <input id="tieuDe" name="tieuDe" required className="input" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="field">
                <label className="label" htmlFor="loai">Loại tờ trình</label>
                <select id="loai" name="loai" className="input">
                  {catalog("proposal_kind").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="duAnId">Dự án</label>
                <select id="duAnId" name="duAnId" className="input" defaultValue="">
                  <option value="">Không gắn dự án</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="soTien">Số tiền đề xuất (đồng)</label>
              <input id="soTien" name="soTien" className="input" inputMode="numeric" placeholder="Ví dụ: 90 triệu" />
            </div>
            <div className="field">
              <label className="label" htmlFor="tomTat">Tóm tắt</label>
              <textarea id="tomTat" name="tomTat" rows={2} className="input" />
            </div>
            <div className="field">
              <label className="label" htmlFor="noiDung">Nội dung tờ trình</label>
              <textarea id="noiDung" name="noiDung" rows={6} className="input" />
            </div>
            <button type="submit" className="btn btn-primary">Tạo tờ trình</button>
          </form>
        </details>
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
          <label className="label" htmlFor="loc-loai">Loại</label>
          <select id="loc-loai" name="loai" className="input" defaultValue={fKind} style={{ width: 190 }}>
            <option value="">Mọi loại</option>
            {catalog("proposal_kind").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="loc-trang-thai">Trạng thái</label>
          <select id="loc-trang-thai" name="trangThai" className="input" defaultValue={fStatus} style={{ width: 210 }}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(PROPOSAL_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <button type="submit" className="btn">Lọc</button>
      </form>

      {proposals.length === 0 ? (
        <EmptyState message="Chưa có tờ trình nào khớp bộ lọc." actionLabel="Xem tất cả tờ trình" actionHref="/to-trinh" />
      ) : (
        <section className="card" style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr><th>Số hiệu</th><th>Tiêu đề</th><th>Dự án</th><th>Loại</th><th className="num">Số tiền</th><th>Trạng thái</th><th>Người soạn</th><th>Ngày tạo</th></tr>
            </thead>
            <tbody>
              {proposals.map((p) => (
                <tr key={p.id}>
                  <td>{p.ref_no}</td>
                  <td><Link href={`/to-trinh/${p.id}`}>{p.title}</Link></td>
                  <td>{projectName(p.project_id)}</td>
                  <td>{catalogLabel("proposal_kind", p.kind_code)}</td>
                  <td className="num">{formatMoney(p.amount)}</td>
                  <td><Badge tone={statusTone(p.status)}>{PROPOSAL_STATUS_LABELS[p.status] ?? p.status}</Badge></td>
                  <td>{userName(p.author_id)}</td>
                  <td>{formatDate(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Shell>
  );
}
