import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, catalog, catalogLabel } from "@/lib/db";
import {
  CONTENT_STATUS_LABELS, ROLE_LABELS, formatDate, todayIso, addDays,
} from "@/lib/domain";
import { taoBai } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, statusTone, Ve, EmptyState } from "@/components/ui";
import { sp, activeUsers, projectOptions, boardOptions, userName, projectName, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

interface ContentRow {
  id: string; title: string; project_id: string | null; kind_code: string;
  channel_code: string; publish_date: string | null; owner_id: string | null;
  status: string; policy_checked: number;
}

export default async function NoiDungPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const view = sp(params, "xem") || "danh-sach";
  const fProject = sp(params, "duAn");
  const fChannel = sp(params, "kenh");
  const fStatus = sp(params, "trangThai");
  const today = todayIso();
  const items = all<ContentRow>(
    `SELECT id, title, project_id, kind_code, channel_code, publish_date, owner_id, status, policy_checked
     FROM content_items
     WHERE (? = '' OR project_id = ?) AND (? = '' OR channel_code = ?) AND (? = '' OR status = ?)
     ORDER BY publish_date IS NULL, publish_date`,
    fProject, fProject, fChannel, fChannel, fStatus, fStatus,
  );
  const projects = projectOptions();

  // Lịch tháng hiện tại
  const [year, month] = today.split("-").map(Number);
  const firstDay = `${year}-${String(month).padStart(2, "0")}-01`;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7; // Thứ Hai = 0
  const byDay = new Map<string, ContentRow[]>();
  for (const item of items) {
    if (!item.publish_date) continue;
    const list = byDay.get(item.publish_date) ?? [];
    list.push(item);
    byDay.set(item.publish_date, list);
  }

  return (
    <Shell user={user} active="/noi-dung">
      <PageHeader
        title="Lịch nội dung"
        subtitle="Bài phải soát đủ quy định và được trưởng phòng duyệt trước khi đăng."
      >
        <Link className="btn" href="/noi-dung?xem=danh-sach"
          style={view === "danh-sach" ? { background: "var(--accent-soft)", fontWeight: 600 } : undefined}>
          Danh sách
        </Link>
        <Link className="btn" href="/noi-dung?xem=lich-thang"
          style={view === "lich-thang" ? { background: "var(--accent-soft)", fontWeight: 600 } : undefined}>
          Lịch tháng
        </Link>
        <details className="create-box">
          <summary className="btn btn-primary">Thêm bài vào lịch</summary>
          <form action={taoBai} className="card" style={{ marginTop: 12, width: 480, maxWidth: "92vw" }}>
            <Ve path="/noi-dung" />
            <div className="field">
              <label className="label" htmlFor="tieuDe">Tiêu đề bài</label>
              <input id="tieuDe" name="tieuDe" required className="input" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="field">
                <label className="label" htmlFor="duAnId">Dự án</label>
                <select id="duAnId" name="duAnId" className="input" defaultValue="">
                  <option value="">Không gắn dự án</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="dangBai">Dạng bài</label>
                <select id="dangBai" name="dangBai" className="input">
                  {catalog("content_kind").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="kenh">Kênh đăng</label>
                <select id="kenh" name="kenh" className="input">
                  {catalog("channel").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="ngayDang">Ngày đăng dự kiến</label>
                <input id="ngayDang" name="ngayDang" type="date" className="input" defaultValue={addDays(today, 3)} />
              </div>
              <div className="field">
                <label className="label" htmlFor="vaiTroLam">Vị trí làm bài</label>
                <select id="vaiTroLam" name="vaiTroLam" className="input" defaultValue="noidung">
                  {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="nguoiLam">Người làm</label>
                <select id="nguoiLam" name="nguoiLam" className="input" defaultValue={user.id}>
                  {activeUsers().map((u) => (
                    <option key={u.id} value={u.id}>{u.full_name} · {ROLE_LABELS[u.role]}</option>
                  ))}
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
              <textarea id="yeuCau" name="yeuCau" rows={2} className="input" />
            </div>
            <div className="field">
              <label className="label" htmlFor="noiDungBai">Nội dung bài (soạn trước)</label>
              <textarea id="noiDungBai" name="noiDungBai" rows={4} className="input" />
            </div>
            <button type="submit" className="btn btn-primary">Thêm bài</button>
          </form>
        </details>
      </PageHeader>
      <Flash searchParams={params} />

      <form method="get" className="card" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 16 }}>
        <input type="hidden" name="xem" value={view} />
        <div>
          <label className="label" htmlFor="loc-du-an">Dự án</label>
          <select id="loc-du-an" name="duAn" className="input" defaultValue={fProject} style={{ width: 220 }}>
            <option value="">Tất cả dự án</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="loc-kenh">Kênh</label>
          <select id="loc-kenh" name="kenh" className="input" defaultValue={fChannel} style={{ width: 190 }}>
            <option value="">Tất cả kênh</option>
            {catalog("channel").map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="loc-trang-thai">Trạng thái</label>
          <select id="loc-trang-thai" name="trangThai" className="input" defaultValue={fStatus} style={{ width: 190 }}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(CONTENT_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <button type="submit" className="btn">Lọc</button>
      </form>

      {view === "lich-thang" ? (
        <section className="card" style={{ overflowX: "auto" }}>
          <h2 className="section-title">Tháng {month}/{year}</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(min(130px, 100%), 1fr))", gap: 8 }}>
            {["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"].map((d) => (
              <div key={d} className="small muted" style={{ fontWeight: 600 }}>{d}</div>
            ))}
            {Array.from({ length: firstWeekday }).map((_, i) => <div key={`trong-${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = addDays(firstDay, i);
              const dayItems = byDay.get(day) ?? [];
              return (
                <div
                  key={day}
                  style={{
                    border: "1px solid var(--line)", borderRadius: 8, padding: 8, minHeight: 92,
                    background: day === today ? "var(--accent-soft)" : "var(--surface)",
                  }}
                >
                  <div className="small" style={{ fontWeight: day === today ? 700 : 500 }}>
                    {i + 1}{day === today ? " · Hôm nay" : ""}
                  </div>
                  {dayItems.map((item) => (
                    <Link
                      key={item.id}
                      href={`/noi-dung/${item.id}`}
                      className="small"
                      style={{ display: "block", marginTop: 6, color: "var(--text)" }}
                    >
                      <Badge tone={statusTone(item.status)}>{CONTENT_STATUS_LABELS[item.status]}</Badge>{" "}
                      {item.title}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </section>
      ) : items.length === 0 ? (
        <EmptyState message="Chưa có bài đăng nào khớp bộ lọc." actionLabel="Xem tất cả bài đăng" actionHref="/noi-dung" />
      ) : (
        <section className="card" style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Bài</th><th>Dự án</th><th>Dạng bài</th><th>Kênh</th>
                <th>Trạng thái</th><th>Soát quy định</th><th>Người làm</th><th>Ngày đăng</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => {
                const late = c.status !== "dang" && c.publish_date && c.publish_date < today;
                return (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/noi-dung/${c.id}`}>{c.title}</Link>
                      {late ? <> <Badge tone="danger">Trễ</Badge></> : null}
                    </td>
                    <td>{projectName(c.project_id)}</td>
                    <td>{catalogLabel("content_kind", c.kind_code)}</td>
                    <td>{catalogLabel("channel", c.channel_code)}</td>
                    <td><Badge tone={statusTone(c.status)}>{CONTENT_STATUS_LABELS[c.status] ?? c.status}</Badge></td>
                    <td>
                      {c.policy_checked
                        ? <Badge tone="ok">Đã soát đủ</Badge>
                        : <Badge tone="warn">Chưa soát đủ</Badge>}
                    </td>
                    <td>{userName(c.owner_id)}</td>
                    <td>{formatDate(c.publish_date)}</td>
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
