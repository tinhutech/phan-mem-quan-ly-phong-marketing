import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, one, catalogLabel } from "@/lib/db";
import {
  TASK_STATUS_LABELS, ROLE_LABELS, PRIORITY_LABELS, formatDate, formatDateTime,
} from "@/lib/domain";
import { binhLuan, nhanViec, xoaViec, suaViec } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve } from "@/components/ui";
import { userName, projectName, activeUsers, type SearchParams } from "@/lib/queries";
import { TaskMoveButtons } from "../page";

export const dynamic = "force-dynamic";

export default async function ChiTietViecPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const task = one<{
    id: string; title: string; project_id: string | null; type_code: string;
    note: string; assignee_role: string; assignee_id: string | null; status: string;
    priority: number; due_date: string | null; moodboard_id: string | null;
    created_by: string; started_at: string | null; submitted_at: string | null;
    approved_by: string | null; completed_at: string | null; created_at: string;
  }>("SELECT * FROM tasks WHERE id = ?", id);
  if (!task) notFound();
  const back = `/viec/${id}`;
  const comments = all<{ id: string; author_id: string; body: string; created_at: string }>(
    "SELECT id, author_id, body, created_at FROM comments WHERE entity_type = 'task' AND entity_id = ? ORDER BY created_at",
    id,
  );
  const board = task.moodboard_id
    ? one<{ id: string; title: string }>("SELECT id, title FROM moodboards WHERE id = ?", task.moodboard_id)
    : undefined;
  const canClaim = task.status === "moi" && !task.assignee_id && (user.role === task.assignee_role || user.role === "truongphong");

  return (
    <Shell user={user} active="/viec">
      <PageHeader title={task.title} subtitle={`${projectName(task.project_id)} · ${catalogLabel("task_type", task.type_code)}`}>
        <Badge tone={statusTone(task.status)}>{TASK_STATUS_LABELS[task.status] ?? task.status}</Badge>
        <Badge tone={task.priority === 1 ? "danger" : "muted"}>{PRIORITY_LABELS[task.priority]}</Badge>
        <Link className="btn" href="/viec">Về bảng việc</Link>
      </PageHeader>
      <Flash searchParams={query} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(360px, 100%), 1fr))", gap: 16 }}>
        <section className="card">
          <h2 className="section-title">Thông tin việc</h2>
          <table>
            <tbody>
              <tr><td className="muted">Người làm</td>
                <td>{task.assignee_id ? userName(task.assignee_id) : `${ROLE_LABELS[task.assignee_role]} (chưa có người)`}</td></tr>
              <tr><td className="muted">Người tạo</td><td>{userName(task.created_by)}</td></tr>
              <tr><td className="muted">Hạn</td><td>{formatDate(task.due_date)}</td></tr>
              <tr><td className="muted">Bắt đầu</td><td>{formatDateTime(task.started_at)}</td></tr>
              <tr><td className="muted">Gửi duyệt</td><td>{formatDateTime(task.submitted_at)}</td></tr>
              <tr><td className="muted">Hoàn thành</td>
                <td>{task.completed_at ? `${formatDateTime(task.completed_at)} · duyệt bởi ${userName(task.approved_by)}` : "—"}</td></tr>
              {board ? (
                <tr><td className="muted">Moodboard</td>
                  <td><Link href={`/moodboard/${board.id}`}>{board.title}</Link></td></tr>
              ) : null}
            </tbody>
          </table>
          <h3 className="section-title" style={{ marginTop: 16 }}>Yêu cầu công việc</h3>
          <p style={{ whiteSpace: "pre-wrap" }}>{task.note || "Chưa ghi yêu cầu chi tiết."}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
            {canClaim ? (
              <form action={nhanViec}>
                <Ve path={back} />
                <input type="hidden" name="viecId" value={task.id} />
                <button type="submit" className="btn btn-primary">Nhận việc</button>
              </form>
            ) : null}
            <TaskMoveButtons t={task} userId={user.id} role={user.role} back={back} />
            {user.role === "truongphong" ? (
              <form action={xoaViec}>
                <Ve path="/viec" />
                <input type="hidden" name="viecId" value={task.id} />
                <button type="submit" className="btn btn-danger" data-confirm="Xóa công việc này cùng toàn bộ bình luận? Hành động không hoàn tác được.">Xóa việc</button>
              </form>
            ) : null}
          </div>
          <p className="small muted">
            Giao việc ngang cấp là đề xuất chờ trưởng phòng duyệt giao.
            Người được giao bắt đầu, gửi duyệt và rút lại việc của mình.
            Duyệt giao, duyệt hoàn thành, trả lại, sửa và xóa việc là quyền của
            trưởng phòng, chặn ở máy chủ.
          </p>
          {user.role === "truongphong" && task.status !== "xong" && task.status !== "huy" ? (
            <form action={suaViec} style={{ marginTop: 16 }}>
              <Ve path={back} />
              <input type="hidden" name="viecId" value={task.id} />
              <h3 className="section-title">Sửa việc (trưởng phòng)</h3>
              <div className="field">
                <label className="label" htmlFor="suaTieuDe">Tiêu đề việc</label>
                <input id="suaTieuDe" name="tieuDe" className="input" defaultValue={task.title} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="field">
                  <label className="label" htmlFor="suaVaiTro">Giao cho vị trí</label>
                  <select id="suaVaiTro" name="vaiTroNhan" className="input" defaultValue={task.assignee_role}>
                    {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="suaNguoiNhan">Giao đích danh</label>
                  <select id="suaNguoiNhan" name="nguoiNhan" className="input" defaultValue={task.assignee_id ?? ""}>
                    <option value="">Để cả vị trí nhận việc</option>
                    {activeUsers().map((u) => (
                      <option key={u.id} value={u.id}>{u.full_name} · {ROLE_LABELS[u.role]}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="suaHan">Hạn</label>
                  <input id="suaHan" name="han" type="date" className="input" defaultValue={task.due_date ?? ""} />
                </div>
                <div className="field">
                  <label className="label" htmlFor="suaMucGap">Mức gấp</label>
                  <select id="suaMucGap" name="mucGap" className="input" defaultValue={String(task.priority)}>
                    {Object.entries(PRIORITY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="suaYeuCau">Yêu cầu công việc</label>
                <textarea id="suaYeuCau" name="yeuCau" rows={3} className="input" defaultValue={task.note} />
              </div>
              <button type="submit" className="btn btn-primary">Lưu việc</button>
            </form>
          ) : null}
        </section>

        <section className="card">
          <h2 className="section-title" id="binh-luan">Bình luận ({comments.length})</h2>
          {comments.length === 0 ? (
            <p className="muted">Chưa có bình luận nào.</p>
          ) : (
            <div style={{ display: "grid", gap: 12, marginBottom: 16 }}>
              {comments.map((c) => (
                <article key={c.id} style={{ borderLeft: "3px solid var(--accent-soft)", paddingLeft: 12 }}>
                  <div className="small">
                    <strong>{userName(c.author_id)}</strong>{" "}
                    <span className="muted">· {formatDateTime(c.created_at)}</span>
                  </div>
                  <p style={{ margin: "4px 0", whiteSpace: "pre-wrap" }}>{c.body}</p>
                </article>
              ))}
            </div>
          )}
          <form action={binhLuan}>
            <Ve path={`${back}#binh-luan`} />
            <input type="hidden" name="loaiDoiTuong" value="task" />
            <input type="hidden" name="doiTuongId" value={task.id} />
            <div className="field">
              <label className="label" htmlFor="noiDung">Thêm bình luận</label>
              <textarea id="noiDung" name="noiDung" required rows={3} className="input"
                placeholder="Ghi tiến độ, vướng mắc hoặc góp ý…" />
            </div>
            <button type="submit" className="btn btn-primary">Gửi bình luận</button>
          </form>
        </section>
      </div>
    </Shell>
  );
}
