import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, one, catalog, catalogLabel } from "@/lib/db";
import { can } from "@/lib/domain";
import { taoDoiTac } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, Ve, EmptyState } from "@/components/ui";
import { sp, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DoiTacPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const fKind = sp(params, "loai");
  const search = sp(params, "tim");
  const showInactive = sp(params, "ngung") === "1";
  const partners = all<{
    id: string; name: string; kind_code: string; contact_name: string;
    phone: string; email: string; active: number;
  }>(
    `SELECT id, name, kind_code, contact_name, phone, email, active FROM partners
     WHERE (? = '' OR kind_code = ?) AND (? = 1 OR active = 1)
       AND (? = '' OR name LIKE '%' || ? || '%' OR phone LIKE '%' || ? || '%')
     ORDER BY name`,
    fKind, fKind, showInactive ? 1 : 0, search, search, search,
  );

  return (
    <Shell user={user} active="/doi-tac">
      <PageHeader title="Đối tác" subtitle="Nhà thầu sự kiện, đơn vị sản xuất, trang web, báo chí và các đối tác khác.">
        {can(user.role, "doiTac") ? (
          <details className="create-box">
            <summary className="btn btn-primary">Thêm đối tác</summary>
            <form action={taoDoiTac} className="card" style={{ marginTop: 12, width: 460, maxWidth: "92vw" }}>
              <Ve path="/doi-tac" />
              <div className="field">
                <label className="label" htmlFor="ten">Tên đối tác</label>
                <input id="ten" name="ten" required className="input" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="loai">Loại đối tác</label>
                  <select id="loai" name="loai" className="input">
                    {catalog("partner_kind").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="nguoiLienHe">Người liên hệ</label>
                  <input id="nguoiLienHe" name="nguoiLienHe" className="input" />
                </div>
                <div className="field">
                  <label className="label" htmlFor="dienThoai">Điện thoại</label>
                  <input id="dienThoai" name="dienThoai" className="input" />
                </div>
                <div className="field">
                  <label className="label" htmlFor="email">Thư điện tử</label>
                  <input id="email" name="email" type="email" className="input" />
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="ghiChu">Ghi chú</label>
                <textarea id="ghiChu" name="ghiChu" rows={2} className="input" />
              </div>
              <button type="submit" className="btn btn-primary">Thêm đối tác</button>
            </form>
          </details>
        ) : null}
      </PageHeader>
      <Flash searchParams={params} />

      <form method="get" className="card" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 16 }}>
        <div>
          <label className="label" htmlFor="tim">Tìm theo tên hoặc điện thoại</label>
          <input id="tim" name="tim" className="input" defaultValue={search} style={{ width: 240 }} />
        </div>
        <div>
          <label className="label" htmlFor="loc-loai">Loại đối tác</label>
          <select id="loc-loai" name="loai" className="input" defaultValue={fKind} style={{ width: 220 }}>
            <option value="">Tất cả loại</option>
            {catalog("partner_kind").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
          </select>
        </div>
        <label style={{ display: "flex", gap: 6, alignItems: "center", paddingBottom: 8 }}>
          <input type="checkbox" name="ngung" value="1" defaultChecked={showInactive} />
          Hiện cả đối tác ngừng hoạt động
        </label>
        <button type="submit" className="btn">Tìm</button>
      </form>

      {partners.length === 0 ? (
        <EmptyState message="Chưa có đối tác nào khớp bộ lọc." actionLabel="Xem tất cả đối tác" actionHref="/doi-tac" />
      ) : (
        <section className="card" style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr><th>Đối tác</th><th>Loại</th><th>Người liên hệ</th><th>Điện thoại</th><th>Thư điện tử</th><th className="num">Dự án đang làm</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>
              {partners.map((p) => {
                const count = one<{ c: number }>(
                  "SELECT COUNT(*) c FROM project_partners WHERE partner_id = ? AND status = 'dang'", p.id,
                )?.c ?? 0;
                return (
                  <tr key={p.id}>
                    <td><Link href={`/doi-tac/${p.id}`}>{p.name}</Link></td>
                    <td>{catalogLabel("partner_kind", p.kind_code)}</td>
                    <td>{p.contact_name || "—"}</td>
                    <td>{p.phone || "—"}</td>
                    <td>{p.email || "—"}</td>
                    <td className="num">{count}</td>
                    <td>{p.active ? <Badge tone="ok">Đang hoạt động</Badge> : <Badge tone="muted">Ngừng hoạt động</Badge>}</td>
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
