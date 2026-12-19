import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, catalogLabel } from "@/lib/db";
import { ROLE_LABELS, can, addDays, todayIso, formatDate } from "@/lib/domain";
import { apDungGoiViec } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, Ve } from "@/components/ui";
import { projectOptions, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function GoiViecPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const packs = all<{ id: string; name: string; anchor_label: string; description: string }>(
    "SELECT id, name, anchor_label, description FROM task_packs WHERE active = 1 ORDER BY name",
  );
  const exampleAnchor = addDays(todayIso(), 30);

  return (
    <Shell user={user} active="/quan-tri/goi-viec">
      <PageHeader
        title="Gói việc mẫu"
        subtitle="Bốn gói việc mẫu theo quy trình của phòng. Hạn từng việc tính theo ngày mốc cộng số ngày lệch."
      >
        <Link className="btn" href="/viec">Về bảng việc</Link>
      </PageHeader>
      <Flash searchParams={params} />
      <div style={{ display: "grid", gap: 16 }}>
        {packs.map((pack) => {
          const items = all<{
            title: string; type_code: string; assignee_role: string; offset_days: number;
          }>(
            "SELECT title, type_code, assignee_role, offset_days FROM task_pack_items WHERE pack_id = ? ORDER BY sort",
            pack.id,
          );
          return (
            <section key={pack.id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <h2 className="section-title" style={{ marginBottom: 4 }}>{pack.name}</h2>
                  <p className="muted" style={{ margin: 0 }}>
                    Ngày mốc: {pack.anchor_label}. {pack.description} Gồm {items.length} việc.
                  </p>
                </div>
                <Badge>{items.length} việc</Badge>
              </div>
              <div style={{ overflowX: "auto", marginTop: 12 }}>
                <table>
                  <thead>
                    <tr><th>Việc</th><th>Loại</th><th>Vị trí nhận</th><th className="num">Lệch so với mốc</th><th>Hạn nếu mốc là {formatDate(exampleAnchor)}</th></tr>
                  </thead>
                  <tbody>
                    {items.map((item, i) => (
                      <tr key={i}>
                        <td>{item.title}</td>
                        <td>{catalogLabel("task_type", item.type_code)}</td>
                        <td>{ROLE_LABELS[item.assignee_role] ?? item.assignee_role}</td>
                        <td className="num">
                          {item.offset_days === 0 ? "Đúng ngày mốc"
                            : item.offset_days < 0 ? `Trước ${-item.offset_days} ngày`
                            : `Sau ${item.offset_days} ngày`}
                        </td>
                        <td>{formatDate(addDays(exampleAnchor, item.offset_days))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {can(user.role, "taoTuGoiViec") ? (
                <form action={apDungGoiViec} style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginTop: 16 }}>
                  <Ve path="/viec" />
                  <input type="hidden" name="goiId" value={pack.id} />
                  <div>
                    <label className="label" htmlFor={`duAn-${pack.id}`}>Dự án</label>
                    <select id={`duAn-${pack.id}`} name="duAnId" className="input" defaultValue="" style={{ width: 240 }}>
                      <option value="">Việc chung cả phòng</option>
                      {projectOptions().map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor={`moc-${pack.id}`}>Ngày mốc ({pack.anchor_label})</label>
                    <input id={`moc-${pack.id}`} name="ngayMoc" type="date" className="input" defaultValue={exampleAnchor} />
                  </div>
                  <button type="submit" className="btn btn-primary">Tạo {items.length} việc từ gói này</button>
                </form>
              ) : (
                <p className="small muted">Chỉ trưởng phòng và marketing tổng hợp mới tạo việc từ gói mẫu được.</p>
              )}
            </section>
          );
        })}
      </div>
    </Shell>
  );
}
