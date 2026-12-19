import { getCurrentUser } from "@/lib/auth";
import { all } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json([], { status: 401 });
  if (user.must_change_password) return Response.json([], { status: 403 });
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return Response.json([]);
  // Thoát ký tự đặc biệt của LIKE để "%" hay "_" không thành tìm tất cả.
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const groups: Array<{ label: string; items: Array<{ title: string; href: string }> }> = [];
  const add = (label: string, rows: Array<{ title: string; href: string }>) => {
    if (rows.length) groups.push({ label, items: rows.slice(0, 5) });
  };
  add("Dự án", all<{ title: string; slug: string }>(
    "SELECT name AS title, slug FROM projects WHERE name LIKE ? ESCAPE '\\' ORDER BY name LIMIT 5", like,
  ).map((r) => ({ title: r.title, href: `/du-an/${r.slug}` })));
  add("Công việc", all<{ title: string; id: string }>(
    "SELECT title, id FROM tasks WHERE title LIKE ? ESCAPE '\\' ORDER BY due_date LIMIT 5", like,
  ).map((r) => ({ title: r.title, href: `/viec/${r.id}` })));
  add("Bài đăng", all<{ title: string; id: string }>(
    "SELECT title, id FROM content_items WHERE title LIKE ? ESCAPE '\\' ORDER BY publish_date LIMIT 5", like,
  ).map((r) => ({ title: r.title, href: `/noi-dung/${r.id}` })));
  add("Chiến dịch", all<{ title: string; id: string }>(
    "SELECT name AS title, id FROM campaigns WHERE name LIKE ? ESCAPE '\\' ORDER BY name LIMIT 5", like,
  ).map((r) => ({ title: r.title, href: `/chien-dich/${r.id}` })));
  add("Sự kiện", all<{ title: string; id: string }>(
    "SELECT name AS title, id FROM events WHERE name LIKE ? ESCAPE '\\' ORDER BY event_date LIMIT 5", like,
  ).map((r) => ({ title: r.title, href: `/su-kien/${r.id}` })));
  add("Tờ trình", all<{ title: string; id: string }>(
    "SELECT ref_no || ' · ' || title AS title, id FROM proposals WHERE title LIKE ? ESCAPE '\\' OR ref_no LIKE ? ESCAPE '\\' ORDER BY created_at DESC LIMIT 5",
    like, like,
  ).map((r) => ({ title: r.title, href: `/to-trinh/${r.id}` })));
  add("Moodboard", all<{ title: string; id: string }>(
    "SELECT title, id FROM moodboards WHERE title LIKE ? ESCAPE '\\' ORDER BY title LIMIT 5", like,
  ).map((r) => ({ title: r.title, href: `/moodboard/${r.id}` })));
  add("Đối tác", all<{ title: string; id: string }>(
    "SELECT name AS title, id FROM partners WHERE name LIKE ? ESCAPE '\\' ORDER BY name LIMIT 5", like,
  ).map((r) => ({ title: r.title, href: `/doi-tac/${r.id}` })));
  return Response.json(groups);
}
