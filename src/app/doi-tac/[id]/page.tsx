import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, one, catalog, catalogLabel } from "@/lib/db";
import { PARTNER_STATUS_LABELS, can, formatMoney, formatMoneyFull } from "@/lib/domain";
import { suaDoiTac, ganDoiTacVaoDuAn, xoaGanDoiTac } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve } from "@/components/ui";
import { projectOptions, type SearchParams } from "@/lib/queries";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function ChiTietDoiTacPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const partner = one<{
    id: string; name: string; kind_code: string; contact_name: string;
    phone: string; email: string; note: string; active: number;
  }>("SELECT * FROM partners WHERE id = ?", id);
  if (!partner) notFound();
  const back = `/doi-tac/${id}`;
  const assignments = all<{
    id: string; project_id: string; project_name: string; slug: string;
    job: string; status: string; quote_amount: number;
  }>(
    `SELECT pp.id, pp.project_id, p.name AS project_name, p.slug, pp.job, pp.status, pp.quote_amount
     FROM project_partners pp JOIN projects p ON p.id = pp.project_id
     WHERE pp.partner_id = ? ORDER BY p.name`,
    id,
  );
  const spentByProject = all<{ project_name: string; s: number }>(
    `SELECT p.name AS project_name, SUM(e.amount) AS s FROM expenses e
     JOIN projects p ON p.id = e.project_id WHERE e.partner_id = ?
     GROUP BY p.name ORDER BY p.name`,
    id,
  );

  return (
    <Shell user={user} active="/doi-tac">
      <PageHeader
        title={partner.name}
        subtitle={`${catalogLabel("partner_kind", partner.kind_code)} · ${partner.contact_name || "Chưa ghi người liên hệ"} · ${partner.phone || "Chưa ghi điện thoại"}`}
      >
        {partner.active ? <Badge tone="ok">Đang hoạt động</Badge> : <Badge tone="muted">Ngừng hoạt động</Badge>}
        <Link className="btn" href="/doi-tac">Về danh sách đối tác</Link>
      </PageHeader>
      <Flash searchParams={query} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(380px, 100%), 1fr))", gap: 16 }}>
        <section className="card">
          <h2 className="section-title">Dự án đối tác tham gia</h2>
          {assignments.length === 0 ? (
            <p className="muted">Đối tác chưa được gắn vào dự án nào.</p>
          ) : (
            <table>
              <thead>
                <tr><th>Dự án</th><th>Công việc</th><th>Trạng thái</th><th className="num">Giá báo</th><th /></tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td><Link href={`/du-an/${a.slug}?the=doi-tac`}>{a.project_name}</Link></td>
                    <td>{a.job}</td>
                    <td><Badge tone={statusTone(a.status)}>{PARTNER_STATUS_LABELS[a.status] ?? a.status}</Badge></td>
                    <td className="num">{formatMoney(a.quote_amount)}</td>
                    <td>
                      {can(user.role, "doiTac") ? (
                        <form action={xoaGanDoiTac}>
                          <Ve path={back} />
                          <input type="hidden" name="ganId" value={a.id} />
                          <button type="submit" className="btn btn-sm btn-danger" data-confirm="Gỡ đối tác khỏi dự án này?">Gỡ</button>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <h2 className="section-title" style={{ marginTop: 24 }}>Tổng chi phí đã chi cho đối tác</h2>
          {spentByProject.length === 0 ? (
            <p className="muted">Chưa có khoản chi phí nào gắn với đối tác này.</p>
          ) : (
            <table>
              <tbody>
                {spentByProject.map((r) => (
                  <tr key={r.project_name}>
                    <td>{r.project_name}</td>
                    <td className="num">{formatMoneyFull(r.s)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {can(user.role, "doiTac") ? (
            <form action={ganDoiTacVaoDuAn} style={{ marginTop: 20 }}>
              <Ve path={back} />
              <input type="hidden" name="doiTacId" value={id} />
              <h3 className="section-title">Gắn đối tác vào dự án</h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="duAnGan">Dự án</label>
                  <select id="duAnGan" name="duAnId" className="input">
                    {projectOptions().map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="congViecGan">Công việc đảm nhận</label>
                  <input id="congViecGan" name="congViec" required className="input" />
                </div>
                <div className="field">
                  <label className="label" htmlFor="trangThaiGan">Trạng thái</label>
                  <select id="trangThaiGan" name="trangThai" className="input" defaultValue="dang">
                    {Object.entries(PARTNER_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="giaBaoGan">Giá báo (đồng)</label>
                  <MoneyInput id="giaBaoGan" name="giaBao" placeholder="Ví dụ: 100 triệu" />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Gắn vào dự án</button>
            </form>
          ) : null}
        </section>

        {can(user.role, "doiTac") ? (
          <form action={suaDoiTac} className="card" style={{ alignSelf: "start" }}>
            <Ve path={back} />
            <input type="hidden" name="doiTacId" value={id} />
            <h2 className="section-title">Sửa thông tin đối tác</h2>
            <div className="field">
              <label className="label" htmlFor="ten">Tên đối tác</label>
              <input id="ten" name="ten" className="input" defaultValue={partner.name} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="field">
                <label className="label" htmlFor="loai">Loại đối tác</label>
                <select id="loai" name="loai" className="input" defaultValue={partner.kind_code}>
                  {catalog("partner_kind").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="nguoiLienHe">Người liên hệ</label>
                <input id="nguoiLienHe" name="nguoiLienHe" className="input" defaultValue={partner.contact_name} />
              </div>
              <div className="field">
                <label className="label" htmlFor="dienThoai">Điện thoại</label>
                <input id="dienThoai" name="dienThoai" className="input" defaultValue={partner.phone} />
              </div>
              <div className="field">
                <label className="label" htmlFor="email">Thư điện tử</label>
                <input id="email" name="email" type="email" className="input" defaultValue={partner.email} />
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="ghiChu">Ghi chú</label>
              <textarea id="ghiChu" name="ghiChu" rows={3} className="input" defaultValue={partner.note} />
            </div>
            <label style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 12 }}>
              <input type="checkbox" name="ngungHoatDong" value="1" defaultChecked={!partner.active} />
              Ngừng hoạt động (ẩn khỏi danh sách mặc định, không xóa lịch sử chi phí)
            </label>
            <button type="submit" className="btn btn-primary">Lưu đối tác</button>
          </form>
        ) : (
          <section className="card" style={{ alignSelf: "start" }}>
            <h2 className="section-title">Thông tin liên hệ</h2>
            <p>{partner.note || "Chưa có ghi chú."}</p>
            <p className="muted">Thư điện tử: {partner.email || "—"}</p>
          </section>
        )}
      </div>
    </Shell>
  );
}
