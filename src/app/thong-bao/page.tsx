import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, one } from "@/lib/db";
import { formatDateTime } from "@/lib/domain";
import { danhDauDaDoc, danhDauTatCaDaDoc } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, Ve, EmptyState } from "@/components/ui";
import { sp, type SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ThongBaoPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const onlyUnread = sp(params, "chuaDoc") === "1";
  const items = all<{
    id: string; title: string; body: string; link: string;
    read_at: string | null; created_at: string;
  }>(
    `SELECT id, title, body, link, read_at, created_at FROM notifications
     WHERE user_id = ? AND (? = 0 OR read_at IS NULL)
     ORDER BY created_at DESC LIMIT 100`,
    user.id, onlyUnread ? 1 : 0,
  );
  const unread = one<{ c: number }>(
    "SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read_at IS NULL", user.id,
  )?.c ?? 0;

  return (
    <Shell user={user} active="/thong-bao">
      <PageHeader
        title="Thông báo"
        subtitle={unread ? `Bạn có ${unread} thông báo chưa đọc.` : "Bạn đã đọc hết thông báo."}
      >
        <Link className="btn" href="/thong-bao?chuaDoc=1">Chỉ chưa đọc</Link>
        <Link className="btn" href="/thong-bao">Tất cả</Link>
        <form action={danhDauTatCaDaDoc}>
          <Ve path="/thong-bao" />
          <button type="submit" className="btn btn-primary">Đánh dấu tất cả đã đọc</button>
        </form>
      </PageHeader>
      <Flash searchParams={params} />
      {items.length === 0 ? (
        <EmptyState message={onlyUnread ? "Không còn thông báo chưa đọc." : "Chưa có thông báo nào."} />
      ) : (
        <section className="card">
          <table>
            <tbody>
              {items.map((n) => (
                <tr key={n.id} style={!n.read_at ? { background: "var(--accent-soft)" } : undefined}>
                  <td style={{ width: 110 }}>
                    {n.read_at ? <Badge tone="muted">Đã đọc</Badge> : <Badge tone="danger">Chưa đọc</Badge>}
                  </td>
                  <td>
                    <strong>{n.title}</strong>
                    {n.body ? <div className="small muted">{n.body}</div> : null}
                    <div className="small muted">{formatDateTime(n.created_at)}</div>
                  </td>
                  <td style={{ width: 220 }}>
                    <form action={danhDauDaDoc} style={{ display: "flex", gap: 6 }}>
                      <Ve path="/thong-bao" />
                      <input type="hidden" name="thongBaoId" value={n.id} />
                      <input type="hidden" name="lienKet" value={n.link} />
                      <button type="submit" className="btn btn-sm">
                        {n.link ? "Mở và đánh dấu đã đọc" : "Đánh dấu đã đọc"}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Shell>
  );
}
