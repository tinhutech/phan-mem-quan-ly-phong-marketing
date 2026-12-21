import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, catalog, catalogLabel } from "@/lib/db";
import {
  TASK_STATUS_LABELS, ROLE_LABELS, PRIORITY_LABELS, can, formatDate,
  todayIso, addDays, diffDays,
} from "@/lib/domain";
import { taoViec, nhanViec, chuyenTrangThaiViec, apDungGoiViec } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve, EmptyState } from "@/components/ui";
import { sp, activeUsers, projectOptions, boardOptions, userName, projectName, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

interface TaskRow {
  id: string; title: string; project_id: string | null; type_code: string;
  assignee_role: string; assignee_id: string | null; status: string;
  priority: number; due_date: string | null; created_by: string;
}

export default async function ViecPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const view = sp(params, "xem") || "bang";
  const fProject = sp(params, "duAn");
  const fRole = sp(params, "viTri");
  const fPriority = sp(params, "mucGap");
  const fStatus = sp(params, "trangThai");
  // Mặc định: nhân viên thấy việc của mình, trưởng phòng thấy toàn phòng.
  const scopeParam = sp(params, "phamVi");
  const mine = scopeParam
    ? scopeParam === "toi"
    : sp(params, "cuaToi") === "1" || user.role !== "truongphong";
  const overdueOnly = sp(params, "quaHan") === "1";
  const today = todayIso();

  let tasks = all<TaskRow>(
    `SELECT id, title, project_id, type_code, assignee_role, assignee_id, status, priority, due_date, created_by
     FROM tasks
     WHERE (? = '' OR project_id = ?) AND (? = '' OR assignee_role = ?)
       AND (? = '' OR priority = CAST(? AS INTEGER)) AND (? = '' OR status = ?)
     ORDER BY due_date IS NULL, due_date, priority`,
    fProject, fProject, fRole, fRole, fPriority, fPriority || "0", fStatus, fStatus,
  );
  if (mine) {
    tasks = tasks.filter(
      (t) =>
        (t.assignee_id === user.id && t.status !== "de_xuat") ||
        (!t.assignee_id && t.assignee_role === user.role && t.status === "moi") ||
        (t.created_by === user.id && t.status === "de_xuat"),
    );
  }
  if (overdueOnly) {
    tasks = tasks.filter((t) => t.status !== "xong" && t.due_date && t.due_date < today);
  }
  const back = "/viec";
  const users = activeUsers();
  const projects = projectOptions();
  const packs = all<{ id: string; name: string; anchor_label: string }>(
    "SELECT id, name, anchor_label FROM task_packs WHERE active = 1 ORDER BY name",
  );

  function TaskCard({ t }: { t: TaskRow }) {
    const overdue = t.status !== "xong" && t.due_date && t.due_date < today;
    const soon = t.status !== "xong" && t.due_date && diffDays(today, t.due_date) <= 1 && !overdue;
    const canClaim = t.status === "moi" && !t.assignee_id && (user.role === t.assignee_role || user.role === "truongphong");
    return (
      <article
        className="card"
        style={{
          padding: 12, marginBottom: 10,
          borderLeft: overdue ? "4px solid var(--danger)" : "1px solid var(--line)",
        }}
      >
        <Link href={`/viec/${t.id}`} style={{ fontWeight: 600, color: "var(--text)" }}>{t.title}</Link>
        <div className="small muted" style={{ margin: "4px 0" }}>
          {projectName(t.project_id)} · {catalogLabel("task_type", t.type_code)}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <Badge tone={t.priority === 1 ? "danger" : "muted"}>{PRIORITY_LABELS[t.priority]}</Badge>
          <span className="small">
            {t.assignee_id ? userName(t.assignee_id) : `${ROLE_LABELS[t.assignee_role]} (chưa có người)`}
          </span>
          <span className="small" style={{ color: overdue ? "var(--danger)" : soon ? "var(--warn)" : "var(--muted)", fontWeight: overdue || soon ? 600 : 400 }}>
            Hạn {formatDate(t.due_date)}{overdue ? " · Quá hạn" : soon ? " · Sắp đến hạn" : ""}
          </span>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
          {canClaim ? (
            <form action={nhanViec}>
              <Ve path={back} />
              <input type="hidden" name="viecId" value={t.id} />
              <button type="submit" className="btn btn-sm btn-primary">Nhận việc</button>
            </form>
          ) : null}
          <TaskMoveButtons t={t} userId={user.id} role={user.role} back={back} />
        </div>
      </article>
    );
  }

  return (
    <Shell user={user} active="/viec">
      <PageHeader title="Công việc" subtitle="Giao việc ngang cấp là đề xuất chờ trưởng phòng duyệt giao. Chỉ trưởng phòng duyệt hoàn thành.">
        <Link className="btn" href={`/viec?xem=${view}&phamVi=toi`} style={mine ? { background: "var(--accent-soft)", fontWeight: 600 } : undefined}>
          Việc của tôi
        </Link>
        <Link className="btn" href={`/viec?xem=${view}&phamVi=tatca`} style={!mine ? { background: "var(--accent-soft)", fontWeight: 600 } : undefined}>
          Toàn phòng
        </Link>
        <Link className="btn" href="/viec?xem=bang" style={view === "bang" ? { background: "var(--accent-soft)", fontWeight: 600 } : undefined}>
          Bảng cột
        </Link>
        <Link className="btn" href="/viec?xem=danh-sach" style={view === "danh-sach" ? { background: "var(--accent-soft)", fontWeight: 600 } : undefined}>
          Danh sách
        </Link>
        <details className="create-box">
          <summary className="btn btn-primary">Tạo công việc</summary>
          <form action={taoViec} className="card" style={{ marginTop: 12, width: 480, maxWidth: "92vw" }}>
            <Ve path={back} />
            <div className="field">
              <label className="label" htmlFor="tieuDe">Tiêu đề việc</label>
              <input id="tieuDe" name="tieuDe" required className="input" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="field">
                <label className="label" htmlFor="duAnId">Dự án</label>
                <select id="duAnId" name="duAnId" className="input" defaultValue="">
                  <option value="">Việc chung cả phòng</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="loaiViec">Loại việc</label>
                <select id="loaiViec" name="loaiViec" className="input">
                  {catalog("task_type").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="vaiTroNhan">Giao cho vị trí</label>
                <select id="vaiTroNhan" name="vaiTroNhan" className="input" defaultValue={user.role}>
                  {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="nguoiNhan">Giao đích danh (tùy chọn)</label>
                <select id="nguoiNhan" name="nguoiNhan" className="input" defaultValue="">
                  <option value="">Để cả vị trí nhận việc</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.full_name} · {ROLE_LABELS[u.role]}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="han">Hạn</label>
                <input id="han" name="han" type="date" className="input" defaultValue={addDays(today, 3)} />
              </div>
              <div className="field">
                <label className="label" htmlFor="mucGap">Mức gấp</label>
                <select id="mucGap" name="mucGap" className="input" defaultValue="2">
                  {Object.entries(PRIORITY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="moodboardId">Moodboard gắn kèm (tùy chọn)</label>
              <select id="moodboardId" name="moodboardId" className="input" defaultValue="">
                <option value="">Không gắn</option>
                {boardOptions().map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="yeuCau">Yêu cầu công việc</label>
              <textarea id="yeuCau" name="yeuCau" rows={3} className="input" />
            </div>
            <p className="small muted">
              Tự giao cho mình hoặc giao cho vị trí của mình thì việc có hiệu lực ngay.
              Giao cho người khác hoặc vị trí khác là đề xuất chờ trưởng phòng duyệt giao.
            </p>
            <button type="submit" className="btn btn-primary">Tạo công việc</button>
          </form>
        </details>
        {can(user.role, "taoTuGoiViec") ? (
          <details className="create-box">
            <summary className="btn">Tạo việc từ gói mẫu</summary>
            <form action={apDungGoiViec} className="card" style={{ marginTop: 12, width: 440, maxWidth: "92vw" }}>
              <Ve path={back} />
              <div className="field">
                <label className="label" htmlFor="goiId">Gói việc mẫu</label>
                <select id="goiId" name="goiId" className="input">
                  {packs.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} (mốc: {p.anchor_label})</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="duAnGoi">Dự án</label>
                <select id="duAnGoi" name="duAnId" className="input" defaultValue="">
                  <option value="">Việc chung cả phòng</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="ngayMoc">Ngày mốc</label>
                <input id="ngayMoc" name="ngayMoc" type="date" className="input" defaultValue={addDays(today, 30)} />
                <p className="small muted">Hạn từng việc được tính theo ngày mốc cộng số ngày lệch trong gói.</p>
              </div>
              <button type="submit" className="btn btn-primary">Tạo các việc trong gói</button>
            </form>
          </details>
        ) : null}
      </PageHeader>
      <Flash searchParams={params} />

      <form method="get" className="card" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 16 }}>
        <input type="hidden" name="xem" value={view} />
        <input type="hidden" name="phamVi" value={mine ? "toi" : "tatca"} />
        <FilterSelect id="loc-du-an" name="duAn" label="Dự án" value={fProject}
          options={[["", "Tất cả dự án"], ...projects.map((p) => [p.id, p.name] as [string, string])]} />
        <FilterSelect id="loc-vi-tri" name="viTri" label="Vị trí" value={fRole}
          options={[["", "Tất cả vị trí"], ...Object.entries(ROLE_LABELS)]} />
        <FilterSelect id="loc-muc-gap" name="mucGap" label="Mức gấp" value={fPriority}
          options={[["", "Mọi mức"], ...Object.entries(PRIORITY_LABELS)]} />
        <FilterSelect id="loc-trang-thai" name="trangThai" label="Trạng thái" value={fStatus}
          options={[["", "Mọi trạng thái"], ...Object.entries(TASK_STATUS_LABELS)]} />
        <label style={{ display: "flex", gap: 6, alignItems: "center", paddingBottom: 8 }}>
          <input type="checkbox" name="quaHan" value="1" defaultChecked={overdueOnly} /> Chỉ việc quá hạn
        </label>
        <button type="submit" className="btn">Lọc</button>
      </form>

      {tasks.length === 0 ? (
        <EmptyState message="Chưa có công việc nào khớp bộ lọc." actionLabel="Xem tất cả công việc" actionHref="/viec" />
      ) : view === "danh-sach" ? (
        <section className="card" style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr><th>Việc</th><th>Dự án</th><th>Trạng thái</th><th>Người làm</th><th>Mức gấp</th><th>Hạn</th></tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id} style={t.status !== "xong" && t.due_date && t.due_date < today
                  ? { borderLeft: "4px solid var(--danger)" } : undefined}>
                  <td><Link href={`/viec/${t.id}`}>{t.title}</Link></td>
                  <td>{projectName(t.project_id)}</td>
                  <td><Badge tone={statusTone(t.status)}>{TASK_STATUS_LABELS[t.status] ?? t.status}</Badge></td>
                  <td>{t.assignee_id ? userName(t.assignee_id) : `${ROLE_LABELS[t.assignee_role]} (chưa có người)`}</td>
                  <td>{PRIORITY_LABELS[t.priority]}</td>
                  <td>{formatDate(t.due_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(min(240px, 100%), 1fr))", gap: 16, overflowX: "auto" }}>
          {Object.entries(TASK_STATUS_LABELS).filter(([status]) => status !== "huy").map(([status, label]) => {
            const column = tasks.filter((t) => t.status === status);
            return (
              <section key={status} aria-label={label}>
                <h2 className="section-title">
                  {label} <span className="muted">({column.length})</span>
                </h2>
                {column.length === 0 ? (
                  <p className="muted small">Chưa có việc ở cột này.</p>
                ) : column.map((t) => <TaskCard key={t.id} t={t} />)}
              </section>
            );
          })}
        </div>
      )}
    </Shell>
  );
}

function FilterSelect({
  id, name, label, value, options,
}: {
  id: string; name: string; label: string; value: string;
  options: Array<[string, string]>;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} name={name} className="input" defaultValue={value} style={{ width: 190 }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

export function TaskMoveButtons({
  t, userId, role, back,
}: {
  t: { id: string; status: string; assignee_id: string | null; assignee_role: string; created_by?: string };
  userId: string; role: string; back: string;
}) {
  const related = t.assignee_id === userId || (!t.assignee_id && t.assignee_role === role);
  const buttons: Array<[string, string]> = [];
  if (t.status === "de_xuat" && role === "truongphong") {
    buttons.push(["moi", "Duyệt giao"]);
  } else if (t.status === "de_xuat" && t.created_by === userId) {
    buttons.push(["huy", "Rút đề xuất"]);
  } else if (role === "truongphong") {
    if (t.status === "moi") buttons.push(["dang", "Bắt đầu"]);
    if (t.status === "dang") buttons.push(["duyet", "Gửi duyệt"], ["xong", "Duyệt xong"]);
    if (t.status === "duyet") buttons.push(["xong", "Duyệt xong"]);
    if (t.status === "xong") buttons.push(["dang", "Mở lại"]);
  } else if (related) {
    if (t.status === "moi") buttons.push(["dang", "Bắt đầu làm"]);
    if (t.status === "dang") buttons.push(["duyet", "Gửi duyệt"]);
    if (t.status === "duyet") buttons.push(["dang", "Rút lại"]);
  }
  return (
    <>
      {buttons.map(([to, label]) => (
        <form key={to} action={chuyenTrangThaiViec}>
          <Ve path={back} />
          <input type="hidden" name="viecId" value={t.id} />
          <input type="hidden" name="trangThaiMoi" value={to} />
          <button type="submit" className={to === "xong" ? "btn btn-sm btn-primary" : "btn btn-sm"}>
            {label}
          </button>
        </form>
      ))}
      {role === "truongphong" && t.status === "de_xuat" ? (
        <details className="create-box">
          <summary className="btn btn-sm btn-danger">Từ chối</summary>
          <form action={chuyenTrangThaiViec} className="card" style={{ marginTop: 8, width: 300 }}>
            <Ve path={back} />
            <input type="hidden" name="viecId" value={t.id} />
            <input type="hidden" name="trangThaiMoi" value="huy" />
            <div className="field">
              <label className="label">Lý do từ chối (bắt buộc)</label>
              <textarea name="lyDo" required rows={2} className="input" />
            </div>
            <button type="submit" className="btn btn-sm btn-danger">Từ chối đề xuất</button>
          </form>
        </details>
      ) : null}
      {role === "truongphong" && t.status === "duyet" ? (
        <details className="create-box">
          <summary className="btn btn-sm btn-danger">Trả lại</summary>
          <form action={chuyenTrangThaiViec} className="card" style={{ marginTop: 8, width: 300 }}>
            <Ve path={back} />
            <input type="hidden" name="viecId" value={t.id} />
            <input type="hidden" name="trangThaiMoi" value="dang" />
            <div className="field">
              <label className="label">Lý do trả lại (bắt buộc)</label>
              <textarea name="lyDo" required rows={2} className="input" />
            </div>
            <button type="submit" className="btn btn-sm btn-danger">Trả lại việc</button>
          </form>
        </details>
      ) : null}
    </>
  );
}
