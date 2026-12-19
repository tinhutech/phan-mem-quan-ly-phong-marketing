import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { formatDateTime } from "@/lib/domain";
import Shell from "@/components/Shell";
import { Flash, PageHeader, EmptyState } from "@/components/ui";
import { sp, activeUsers, projectOptions, userName, projectName, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

const ENTITY_LABELS: Record<string, string> = {
  user: "Người dùng", project: "Dự án", task: "Công việc", content: "Bài đăng",
  campaign: "Chiến dịch", event: "Sự kiện", partner: "Đối tác",
  proposal: "Tờ trình", moodboard: "Moodboard", expense: "Chi phí",
};

export default async function NhatKyPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  if (user.role !== "truongphong") {
    redirect("/?loi=" + encodeURIComponent("Chỉ trưởng phòng mới xem được nhật ký hoạt động."));
  }
  const params = await searchParams;
  const fActor = sp(params, "nguoi");
  const fEntity = sp(params, "doiTuong");
  const fProject = sp(params, "duAn");
  const rows = all<{
    id: string; actor_id: string | null; entity_type: string;
    project_id: string | null; summary: string; created_at: string;
  }>(
    `SELECT id, actor_id, entity_type, project_id, summary, created_at FROM activity_log
     WHERE (? = '' OR actor_id = ?) AND (? = '' OR entity_type = ?)
       AND (? = '' OR project_id = ?)
     ORDER BY created_at DESC LIMIT 200`,
    fActor, fActor, fEntity, fEntity, fProject, fProject,
  );

  return (
    <Shell user={user} active="/quan-tri/nhat-ky">
      <PageHeader
        title="Nhật ký hoạt động"
        subtitle="Chỉ trưởng phòng xem được. Nhật ký chỉ đọc, không sửa và không xóa từ giao diện."
      />
      <Flash searchParams={params} />
      <form method="get" className="card" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 16 }}>
        <div>
          <label className="label" htmlFor="loc-nguoi">Người thực hiện</label>
          <select id="loc-nguoi" name="nguoi" className="input" defaultValue={fActor} style={{ width: 220 }}>
            <option value="">Tất cả mọi người</option>
            {activeUsers().map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="loc-doi-tuong">Đối tượng</label>
          <select id="loc-doi-tuong" name="doiTuong" className="input" defaultValue={fEntity} style={{ width: 200 }}>
            <option value="">Mọi đối tượng</option>
            {Object.entries(ENTITY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="loc-du-an">Dự án</label>
          <select id="loc-du-an" name="duAn" className="input" defaultValue={fProject} style={{ width: 220 }}>
            <option value="">Tất cả dự án</option>
            {projectOptions(true).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <button type="submit" className="btn">Lọc</button>
      </form>

      {rows.length === 0 ? (
        <EmptyState message="Chưa có dòng nhật ký nào khớp bộ lọc." actionLabel="Xem toàn bộ nhật ký" actionHref="/quan-tri/nhat-ky" />
      ) : (
        <section className="card" style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr><th>Thời gian</th><th>Người thực hiện</th><th>Đối tượng</th><th>Dự án</th><th>Nội dung</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(r.created_at)}</td>
                  <td>{userName(r.actor_id)}</td>
                  <td>{ENTITY_LABELS[r.entity_type] ?? r.entity_type}</td>
                  <td>{r.project_id ? projectName(r.project_id) : "—"}</td>
                  <td>{r.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Shell>
  );
}
