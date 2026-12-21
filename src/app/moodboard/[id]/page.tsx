import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, one } from "@/lib/db";
import { themMucBangCamHung, xoaMucBangCamHung, luuTruBangCamHung } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, Ve } from "@/components/ui";
import { sp, projectName, userName, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

const TYPE_LABELS: Record<string, string> = {
  image: "Ảnh", color: "Màu", note: "Ghi chú", link: "Liên kết",
};

export default async function ChiTietBangPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const board = one<{
    id: string; title: string; description: string; project_id: string | null;
    owner_id: string; archived: number;
  }>("SELECT * FROM moodboards WHERE id = ?", id);
  if (!board) notFound();
  const back = `/moodboard/${id}`;
  const canEdit = user.role === "truongphong" || board.owner_id === user.id;
  const fType = sp(query, "loai");
  const fTag = sp(query, "nhan");
  let items = all<{
    id: string; type: string; storage_path: string; color_hex: string;
    text: string; url: string; caption: string; tags: string; size: string;
  }>(
    "SELECT id, type, storage_path, color_hex, text, url, caption, tags, size FROM moodboard_items WHERE board_id = ? ORDER BY sort",
    id,
  );
  if (fType) items = items.filter((i) => i.type === fType);
  if (fTag) items = items.filter((i) => i.tags.toLowerCase().includes(fTag.toLowerCase()));

  return (
    <Shell user={user} active="/moodboard">
      <PageHeader
        title={board.title}
        subtitle={`${board.project_id ? projectName(board.project_id) : "Bảng chung của phòng"} · chủ bảng ${userName(board.owner_id)}${board.description ? ` · ${board.description}` : ""}`}
      >
        {board.archived ? <Badge tone="muted">Đã lưu trữ</Badge> : null}
        {canEdit ? (
          <form action={luuTruBangCamHung}>
            <Ve path={back} />
            <input type="hidden" name="bangId" value={id} />
            <button type="submit" className="btn">
              {board.archived ? "Bỏ lưu trữ" : "Lưu trữ bảng"}
            </button>
          </form>
        ) : null}
        <Link className="btn" href="/moodboard">Về danh sách bảng</Link>
      </PageHeader>
      <Flash searchParams={query} />
      {!canEdit ? (
        <p className="muted">Bạn đang xem bảng của người khác. Chỉ chủ bảng và trưởng phòng mới thêm, sửa, xóa mục được.</p>
      ) : null}

      <form method="get" className="card" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 16 }}>
        <div>
          <label className="label" htmlFor="loc-loai">Loại mục</label>
          <select id="loc-loai" name="loai" className="input" defaultValue={fType} style={{ width: 180 }}>
            <option value="">Mọi loại</option>
            {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="loc-nhan">Nhãn</label>
          <input id="loc-nhan" name="nhan" className="input" defaultValue={fTag} style={{ width: 200 }} placeholder="Ví dụ: màu" />
        </div>
        <button type="submit" className="btn">Lọc</button>
      </form>

      {items.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: 32 }}>
          <p className="muted" style={{ marginTop: 0 }}>Bảng chưa có mục nào khớp bộ lọc.</p>
        </div>
      ) : (
        <div className="masonry">
          {items.map((item) => (
            <article key={item.id} className="card" style={{ padding: 0, overflow: "hidden" }}>
              {item.type === "image" && item.storage_path ? (
                // Ảnh do người dùng tải lên hoặc ảnh mẫu có sẵn.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.storage_path} alt={item.caption || "Ảnh trong bảng cảm hứng"}
                  style={{ width: "100%", display: "block", objectFit: "cover" }} />
              ) : null}
              {item.type === "color" ? (
                <div style={{ background: item.color_hex, height: item.size === "l" ? 190 : 130 }} />
              ) : null}
              <div style={{ padding: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <Badge>{TYPE_LABELS[item.type] ?? item.type}</Badge>
                  {item.type === "color" ? <strong>{item.color_hex.toUpperCase()}</strong> : null}
                </div>
                {item.type === "note" ? (
                  <p style={{ whiteSpace: "pre-wrap", fontSize: 15 }}>{item.text}</p>
                ) : null}
                {item.type === "link" ? (
                  <p>
                    <a href={item.url} target="_blank" rel="noreferrer">
                      {item.caption || item.url}
                    </a>
                    <span className="small muted" style={{ display: "block" }}>{item.url}</span>
                  </p>
                ) : null}
                {item.caption && item.type !== "link" ? <p style={{ marginBottom: 4 }}>{item.caption}</p> : null}
                {item.tags ? (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {item.tags.split(",").map((t) => t.trim()).filter(Boolean).map((t) => (
                      <Badge key={t} tone="muted">{t}</Badge>
                    ))}
                  </div>
                ) : null}
                {canEdit ? (
                  <form action={xoaMucBangCamHung} style={{ marginTop: 10 }}>
                    <Ve path={back} />
                    <input type="hidden" name="mucId" value={item.id} />
                    <button type="submit" className="btn btn-sm btn-danger" data-confirm="Xóa mục này khỏi bảng cảm hứng?">Xóa mục</button>
                  </form>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      {canEdit ? (
        <section className="card" style={{ marginTop: 20 }}>
          <h2 className="section-title">Thêm mục vào bảng</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))", gap: 20 }}>
            <form action={themMucBangCamHung} encType="multipart/form-data">
              <Ve path={back} />
              <input type="hidden" name="bangId" value={id} />
              <input type="hidden" name="loaiMuc" value="image" />
              <h3 className="section-title">Mục ảnh</h3>
              <div className="field">
                <label className="label" htmlFor="anhMau">Chọn ảnh mẫu có sẵn</label>
                <select id="anhMau" name="anhMau" className="input" defaultValue="">
                  <option value="">Không chọn, tải ảnh của tôi lên</option>
                  <option value="/mau/mau-1.svg">Ảnh mẫu minh họa 1</option>
                  <option value="/mau/mau-2.svg">Ảnh mẫu minh họa 2</option>
                  <option value="/mau/mau-3.svg">Ảnh mẫu minh họa 3</option>
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="tepAnh">Hoặc tải ảnh lên (jpg, png, webp, tối đa 10 MB)</label>
                <input id="tepAnh" name="tepAnh" type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" className="input" />
              </div>
              <CaptionFields prefix="anh" />
              <button type="submit" className="btn btn-primary">Thêm ảnh</button>
            </form>

            <form action={themMucBangCamHung}>
              <Ve path={back} />
              <input type="hidden" name="bangId" value={id} />
              <input type="hidden" name="loaiMuc" value="color" />
              <h3 className="section-title">Mục màu</h3>
              <div className="field">
                <label className="label" htmlFor="maMau">Mã màu dạng #RRGGBB</label>
                <input id="maMau" name="maMau" className="input" defaultValue="#0B6E6E" pattern="#[0-9a-fA-F]{6}" required />
              </div>
              <CaptionFields prefix="mau" />
              <button type="submit" className="btn btn-primary">Thêm màu</button>
            </form>

            <form action={themMucBangCamHung}>
              <Ve path={back} />
              <input type="hidden" name="bangId" value={id} />
              <input type="hidden" name="loaiMuc" value="note" />
              <h3 className="section-title">Mục ghi chú</h3>
              <div className="field">
                <label className="label" htmlFor="ghiChuMuc">Ghi chú (tối đa 500 ký tự)</label>
                <textarea id="ghiChuMuc" name="ghiChu" rows={3} maxLength={500} required className="input" />
              </div>
              <CaptionFields prefix="ghi" />
              <button type="submit" className="btn btn-primary">Thêm ghi chú</button>
            </form>

            <form action={themMucBangCamHung}>
              <Ve path={back} />
              <input type="hidden" name="bangId" value={id} />
              <input type="hidden" name="loaiMuc" value="link" />
              <h3 className="section-title">Mục liên kết</h3>
              <div className="field">
                <label className="label" htmlFor="lienKetMuc">Địa chỉ bắt đầu bằng https://</label>
                <input id="lienKetMuc" name="lienKet" type="url" required className="input" placeholder="https://…" />
              </div>
              <CaptionFields prefix="lien" />
              <button type="submit" className="btn btn-primary">Thêm liên kết</button>
            </form>
          </div>
        </section>
      ) : null}
    </Shell>
  );
}

function CaptionFields({ prefix }: { prefix: string }) {
  return (
    <>
      <div className="field">
        <label className="label" htmlFor={`${prefix}-chuThich`}>Chú thích</label>
        <input id={`${prefix}-chuThich`} name="chuThich" className="input" />
      </div>
      <div className="field">
        <label className="label" htmlFor={`${prefix}-nhan`}>Nhãn (cách nhau bằng dấu phẩy)</label>
        <input id={`${prefix}-nhan`} name="nhan" className="input" placeholder="Ví dụ: màu, nhận diện" />
      </div>
    </>
  );
}
