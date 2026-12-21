import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all, one, projectBudget } from "@/lib/db";
import {
  ROLE_LABELS, PHASE_LABELS, BUDGET_LABELS, formatMoney, formatDate,
  todayIso, addDays, diffDays, budgetState,
} from "@/lib/domain";
import Shell from "@/components/Shell";
import { Flash, PageHeader, StatCard, Badge, ProgressBar } from "@/components/ui";
import type { SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

const ROLE_INTRO: Record<string, string> = {
  truongphong: "Kế hoạch, ngân sách, tờ trình, giao việc và duyệt việc, bài đăng của cả phòng.",
  digital: "Chạy quảng cáo, nhập số liệu theo ngày và theo dõi chi phí mỗi khách.",
  noidung: "Bài viết, kịch bản, lịch nội dung và soát quy định trước khi gửi duyệt.",
  thietke: "Ảnh, ấn phẩm, bộ nhận diện và bảng cảm hứng của các dự án.",
  dungphim: "Quay, dựng và xuất video cho các dự án.",
  tonghop: "Nghiên cứu thị trường, theo dõi ngân sách, báo cáo và bộ công cụ bán hàng.",
  sukien: "Chương trình, địa điểm, khách mời và danh sách chuẩn bị sự kiện.",
};

function count(sql: string, ...params: unknown[]): number {
  return one<{ c: number }>(sql, ...params)?.c ?? 0;
}

export default async function TongQuanPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  if (user.must_change_password) redirect("/doi-mat-khau");
  const params = await searchParams;
  const today = todayIso();
  const isTp = user.role === "truongphong";

  const myTasks = count(
    "SELECT COUNT(*) c FROM tasks WHERE status IN ('moi','dang','duyet') AND (assignee_id = ? OR (assignee_id IS NULL AND assignee_role = ?))",
    user.id, user.role,
  );
  const overdue = count(
    "SELECT COUNT(*) c FROM tasks WHERE status IN ('moi','dang','duyet') AND due_date < ?", today,
  );
  const myOverdue = count(
    "SELECT COUNT(*) c FROM tasks WHERE status IN ('moi','dang','duyet') AND due_date < ? AND (assignee_id = ? OR (assignee_id IS NULL AND assignee_role = ?))",
    today, user.id, user.role,
  );
  const waitAssign = count(
    "SELECT COUNT(*) c FROM tasks WHERE status = 'de_xuat'",
  ) + count("SELECT COUNT(*) c FROM content_items WHERE status = 'de_xuat'");
  const waitTasks = count("SELECT COUNT(*) c FROM tasks WHERE status = 'duyet'");
  const waitContent = count("SELECT COUNT(*) c FROM content_items WHERE status = 'duyet'");
  const waitProposals = count(
    "SELECT COUNT(*) c FROM proposals WHERE status IN ('cho_truong_phong','da_trinh')",
  );
  const runningCampaigns = count("SELECT COUNT(*) c FROM campaigns WHERE status = 'chay'");
  const upcomingEvents = count(
    "SELECT COUNT(*) c FROM events WHERE status IN ('chuanbi','dien') AND event_date BETWEEN ? AND ?",
    today, addDays(today, 30),
  );
  const lateContent = count(
    "SELECT COUNT(*) c FROM content_items WHERE status <> 'dang' AND publish_date < ?", today,
  );
  const uncheckedContent = count(
    "SELECT COUNT(*) c FROM content_items WHERE policy_checked = 0 AND status IN ('y','lam')",
  );
  const kitLeft = count("SELECT COUNT(*) c FROM kit_items WHERE done = 0");
  const checklistLeft = count(
    `SELECT COUNT(*) c FROM event_checklist ec JOIN events e ON e.id = ec.event_id
     WHERE ec.done = 0 AND e.status IN ('chuanbi','dien')`,
  );
  const missingDaily = count(
    `SELECT COUNT(*) c FROM campaigns c WHERE c.status = 'chay'
     AND NOT EXISTS (SELECT 1 FROM campaign_daily cd WHERE cd.campaign_id = c.id AND cd.day = ?)`,
    addDays(today, -1),
  );

  const projects = all<{
    id: string; name: string; slug: string; phase: string; launch_date: string | null;
  }>("SELECT id, name, slug, phase, launch_date FROM projects WHERE archived = 0 ORDER BY name");

  const budgetWarnings: Array<{ project: string; slug: string; grp: string; planned: number; spent: number; state: string }> = [];
  let totalPlanned = 0;
  let totalSpent = 0;
  for (const p of projects) {
    for (const b of projectBudget(p.id)) {
      totalPlanned += b.planned;
      totalSpent += b.spent;
      const state = budgetState(b.planned, b.spent);
      if (state !== "ok") {
        budgetWarnings.push({ project: p.name, slug: p.slug, grp: b.grp, planned: b.planned, spent: b.spent, state });
      }
    }
  }

  const waitList = all<{ id: string; title: string; due_date: string | null; kind: string }>(
    `SELECT id, title, due_date, 'Việc' AS kind FROM tasks WHERE status = 'duyet'
     UNION ALL
     SELECT id, title, publish_date AS due_date, 'Bài đăng' AS kind FROM content_items WHERE status = 'duyet'
     ORDER BY due_date`,
  );
  const overdueList = all<{ id: string; title: string; due_date: string; assignee_role: string }>(
    "SELECT id, title, due_date, assignee_role FROM tasks WHERE status <> 'xong' AND due_date < ? ORDER BY due_date LIMIT 8",
    today,
  );
  const workload = all<{ assignee_role: string; c: number }>(
    "SELECT assignee_role, COUNT(*) c FROM tasks WHERE status <> 'xong' GROUP BY assignee_role ORDER BY c DESC",
  );
  const nextEvents = all<{ id: string; name: string; event_date: string; place: string }>(
    `SELECT id, name, event_date, place FROM events
     WHERE status IN ('chuanbi','dien') AND event_date >= ? ORDER BY event_date LIMIT 5`,
    today,
  );
  const nextContent = all<{ id: string; title: string; publish_date: string; status: string }>(
    `SELECT id, title, publish_date, status FROM content_items
     WHERE publish_date BETWEEN ? AND ? ORDER BY publish_date LIMIT 7`,
    today, addDays(today, 7),
  );

  return (
    <Shell user={user} active="/">
      <PageHeader
        title="Tổng quan"
        subtitle={`${user.full_name} · ${ROLE_LABELS[user.role]}. ${ROLE_INTRO[user.role] ?? ""}`}
      />
      <Flash searchParams={params} />

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
        {isTp ? (
          <>
            <StatCard label="Đề xuất chờ duyệt giao" value={waitAssign} href="/viec?trangThai=de_xuat&phamVi=tatca" tone={waitAssign ? "warn" : undefined} />
            <StatCard label="Việc chờ duyệt" value={waitTasks} href="/viec?trangThai=duyet&phamVi=tatca" tone={waitTasks ? "warn" : undefined} />
            <StatCard label="Bài chờ duyệt" value={waitContent} href="/noi-dung?trangThai=duyet" tone={waitContent ? "warn" : undefined} />
            <StatCard label="Tờ trình đang chờ" value={waitProposals} href="/to-trinh" tone={waitProposals ? "warn" : undefined} />
            <StatCard label="Việc quá hạn cả phòng" value={overdue} href="/viec?quaHan=1&phamVi=tatca" tone={overdue ? "danger" : undefined} />
            <StatCard label="Chiến dịch đang chạy" value={runningCampaigns} href="/chien-dich" />
            <StatCard label="Sự kiện 30 ngày tới" value={upcomingEvents} href="/su-kien" />
          </>
        ) : (
          <>
            <StatCard label="Việc của tôi chưa xong" value={myTasks} href="/viec?phamVi=toi" />
            <StatCard label="Việc của tôi quá hạn" value={myOverdue} href="/viec?phamVi=toi&quaHan=1" tone={myOverdue ? "danger" : undefined} />
            {user.role === "digital" ? (
              <StatCard label="Chiến dịch chưa nhập số liệu hôm qua" value={missingDaily} href="/chien-dich" tone={missingDaily ? "warn" : undefined} />
            ) : null}
            {user.role === "noidung" ? (
              <>
                <StatCard label="Bài đã quá ngày đăng" value={lateContent} href="/noi-dung" tone={lateContent ? "danger" : undefined} />
                <StatCard label="Bài chưa soát đủ quy định" value={uncheckedContent} href="/noi-dung" tone={uncheckedContent ? "warn" : undefined} />
              </>
            ) : null}
            {user.role === "tonghop" ? (
              <StatCard label="Mục bộ công cụ bán hàng chưa xong" value={kitLeft} href="/du-an" tone={kitLeft ? "warn" : undefined} />
            ) : null}
            {user.role === "sukien" ? (
              <>
                <StatCard label="Sự kiện sắp tới" value={upcomingEvents} href="/su-kien" />
                <StatCard label="Mục chuẩn bị chưa xong" value={checklistLeft} href="/su-kien" tone={checklistLeft ? "warn" : undefined} />
              </>
            ) : null}
            <StatCard label="Chiến dịch đang chạy" value={runningCampaigns} href="/chien-dich" />
            <StatCard label="Sự kiện 30 ngày tới" value={upcomingEvents} href="/su-kien" />
          </>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(460px, 100%), 1fr))", gap: 16 }}>
        <section className="card">
          <h2 className="section-title">Chờ duyệt và quá hạn</h2>
          {waitList.length === 0 && overdueList.length === 0 ? (
            <p className="muted">Không có việc nào chờ duyệt hoặc quá hạn.</p>
          ) : (
            <table>
              <tbody>
                {waitList.map((w) => (
                  <tr key={w.kind + w.id}>
                    <td><Badge tone="warn">{w.kind} chờ duyệt</Badge></td>
                    <td>
                      <Link href={w.kind === "Việc" ? `/viec/${w.id}` : `/noi-dung/${w.id}`}>{w.title}</Link>
                    </td>
                    <td className="num">{formatDate(w.due_date)}</td>
                  </tr>
                ))}
                {overdueList.map((t) => (
                  <tr key={t.id}>
                    <td><Badge tone="danger">Quá hạn</Badge></td>
                    <td><Link href={`/viec/${t.id}`}>{t.title}</Link>
                      <div className="small muted">{ROLE_LABELS[t.assignee_role] ?? t.assignee_role}</div>
                    </td>
                    <td className="num">{formatDate(t.due_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card">
          <h2 className="section-title">Ngân sách toàn phòng</h2>
          <p style={{ marginTop: 0 }}>
            Đã chi <strong>{formatMoney(totalSpent)}</strong> trên kế hoạch{" "}
            <strong>{formatMoney(totalPlanned)}</strong>
            {totalPlanned > 0 ? ` (${Math.round((totalSpent / totalPlanned) * 100)}%)` : ""}.
          </p>
          <ProgressBar
            percent={totalPlanned ? (totalSpent / totalPlanned) * 100 : 0}
            state={budgetState(totalPlanned, totalSpent)}
          />
          {budgetWarnings.length > 0 ? (
            <table style={{ marginTop: 12 }}>
              <tbody>
                {budgetWarnings.map((b) => (
                  <tr key={b.slug + b.grp}>
                    <td>
                      <Link href={`/du-an/${b.slug}?the=ngan-sach`}>{b.project}</Link>
                      <div className="small muted">{BUDGET_LABELS[b.grp]}</div>
                    </td>
                    <td className="num">
                      {formatMoney(b.spent)} / {formatMoney(b.planned)}
                    </td>
                    <td>
                      <Badge tone={b.state === "danger" ? "danger" : "warn"}>
                        {b.planned ? `${Math.round((b.spent / b.planned) * 100)}%` : "Vượt"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">Chưa có nhóm ngân sách nào chạm ngưỡng 90%.</p>
          )}
        </section>

        <section className="card">
          <h2 className="section-title">Dự án theo giai đoạn</h2>
          <table>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/du-an/${p.slug}`}>{p.name}</Link></td>
                  <td><Badge>{PHASE_LABELS[p.phase] ?? p.phase}</Badge></td>
                  <td className="num">
                    {p.launch_date
                      ? diffDays(today, p.launch_date) >= 0
                        ? `Còn ${diffDays(today, p.launch_date)} ngày đến mở bán`
                        : `Đã mở bán ${formatDate(p.launch_date)}`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2 className="section-title" style={{ marginTop: 20 }}>Khối lượng việc theo vị trí</h2>
          <table>
            <tbody>
              {workload.map((w) => (
                <tr key={w.assignee_role}>
                  <td>{ROLE_LABELS[w.assignee_role] ?? w.assignee_role}</td>
                  <td className="num">{w.c} việc chưa xong</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2 className="section-title">Sự kiện sắp tới</h2>
          {nextEvents.length === 0 ? (
            <p className="muted">Chưa có sự kiện sắp tới.</p>
          ) : (
            <table>
              <tbody>
                {nextEvents.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <Link href={`/su-kien/${e.id}`}>{e.name}</Link>
                      <div className="small muted">{e.place}</div>
                    </td>
                    <td className="num">{formatDate(e.event_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <h2 className="section-title" style={{ marginTop: 20 }}>Bài đăng 7 ngày tới</h2>
          {nextContent.length === 0 ? (
            <p className="muted">Chưa có bài đăng trong 7 ngày tới.</p>
          ) : (
            <table>
              <tbody>
                {nextContent.map((c) => (
                  <tr key={c.id}>
                    <td><Link href={`/noi-dung/${c.id}`}>{c.title}</Link></td>
                    <td className="num">{formatDate(c.publish_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </Shell>
  );
}
