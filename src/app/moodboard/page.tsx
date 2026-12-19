import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, one } from "@/lib/db";
import { formatDate } from "@/lib/domain";
import { taoBangCamHung } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, Ve, EmptyState } from "@/components/ui";
import { sp, projectOptions, projectName, userName, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function MoodboardPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const fProject = sp(params, "duAn");
  const showArchived = sp(params, "luuTru") === "1";
  const boards = all<{
    id: string; title: string; description: string; project_id: string | null;
    owner_id: string; archived: number; updated_at: string; item_count: number;
    cover: string | null;
  }>(
    `SELECT m.id, m.title, m.description, m.project_id, m.owner_id, m.archived, m.updated_at,
       COUNT(i.id) AS item_count,
       (SELECT storage_path FROM moodboard_items WHERE board_id = m.id AND type = 'image' ORDER BY sort LIMIT 1) AS cover
     FROM moodboards m LEFT JOIN moodboard_items i ON i.board_id = m.id
     WHERE (? = '' OR m.project_id = ?) AND (? = 1 OR m.archived = 0)
     GROUP BY m.id ORDER BY m.updated_at DESC`,
    fProject, fProject, showArchived ? 1 : 0,
  );
  const projects = projectOptions();

  return (
    <Shell user={user} active="/moodboard">
      <PageHeader
        title="Moodboard (bảng cảm hứng)"
        subtitle="Nơi gom ảnh, màu, ghi chú và liên kết tham khảo cho dự án, việc và bài đăng."
      >
        <details className="create-box">
          <summary className="btn btn-primary">Tạo moodboard</summary>
          <form action={taoBangCamHung} className="card" style={{ marginTop: 12, width: 440, maxWidth: "92vw" }}>
            <Ve path="/moodboard" />
            <div className="field">
              <label className="label" htmlFor="tieuDe">Tên bảng cảm hứng</label>
              <input id="tieuDe" name="tieuDe" required className="input" />
            </div>
            <div className="field">
              <label className="label" htmlFor="duAnId">Dự án (tùy chọn)</label>
              <select id="duAnId" name="duAnId" className="input" defaultValue="">
                <option value="">Bảng chung của phòng</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="moTa">Mô tả</label>
              <textarea id="moTa" name="moTa" rows={2} className="input" />
            </div>
            <button type="submit" className="btn btn-primary">Tạo bảng</button>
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
        <label style={{ display: "flex", gap: 6, alignItems: "center", paddingBottom: 8 }}>
          <input type="checkbox" name="luuTru" value="1" defaultChecked={showArchived} />
          Hiện cả bảng đã lưu trữ
        </label>
        <button type="submit" className="btn">Lọc</button>
      </form>

      {boards.length === 0 ? (
        <EmptyState message="Chưa có bảng cảm hứng nào khớp bộ lọc." actionLabel="Xem tất cả bảng" actionHref="/moodboard" />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
          {boards.map((b) => (
            <article key={b.id} className="card" style={{ padding: 0, overflow: "hidden" }}>
              {b.cover ? (
                // Ảnh bìa lấy từ mục ảnh đầu tiên của bảng.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.cover} alt={`Ảnh bìa bảng ${b.title}`}
                  style={{ width: "100%", height: 170, objectFit: "cover", display: "block" }} />
              ) : (
                <div style={{ height: 170, background: "var(--accent-soft)", display: "flex", alignItems: "center", justifyContent: "center" }} className="muted">
                  Chưa có ảnh bìa
                </div>
              )}
              <div style={{ padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <Link href={`/moodboard/${b.id}`} style={{ fontWeight: 600, fontSize: 16, color: "var(--text)" }}>
                    {b.title}
                  </Link>
                  {b.archived ? <Badge tone="muted">Đã lưu trữ</Badge> : null}
                </div>
                <p className="muted small" style={{ margin: "6px 0" }}>
                  {b.project_id ? projectName(b.project_id) : "Bảng chung"} · chủ bảng {userName(b.owner_id)}
                  <br />{b.item_count} mục · sửa {formatDate(b.updated_at)}
                </p>
                {b.description ? <p className="small" style={{ margin: 0 }}>{b.description}</p> : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </Shell>
  );
}
