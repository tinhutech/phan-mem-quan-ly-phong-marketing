import Database from "better-sqlite3";
import { randomUUID, scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { addDays, todayIso } from "./domain";

// Cơ sở dữ liệu local cho bản chạy minh họa: SQLite một tệp trong thư mục data/.
// Đường triển khai Supabase/Postgres nằm ở supabase/migrations (xem README).

export type Row = Record<string, unknown>;

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "phong-marketing.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;
  fs.mkdirSync(path.join(DATA_DIR, "uploads"), { recursive: true });
  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  createSchema(db);
  seedIfEmpty(db);
  return db;
}

export function newId(): string {
  return randomUUID();
}
export function nowIso(): string {
  return new Date().toISOString();
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  const parts = String(stored).split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const hash = scryptSync(password, parts[1], 64);
  const expected = Buffer.from(parts[2], "hex");
  return expected.length === hash.length && timingSafeEqual(hash, expected);
}

function createSchema(d: Database.Database) {
  d.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, full_name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL, role TEXT NOT NULL, phone TEXT DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1, must_change_password INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL, expires_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS catalog (
    kind TEXT NOT NULL, code TEXT NOT NULL, label TEXT NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (kind, code)
  );
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, slug TEXT NOT NULL UNIQUE,
    developer TEXT DEFAULT '', location TEXT DEFAULT '', description TEXT DEFAULT '',
    phase TEXT NOT NULL DEFAULT 'chuanbi', plan_state TEXT NOT NULL DEFAULT 'soan',
    launch_date TEXT, accent_color TEXT DEFAULT '#0B6E6E',
    archived INTEGER NOT NULL DEFAULT 0, created_by TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS project_budgets (
    project_id TEXT NOT NULL REFERENCES projects(id), grp TEXT NOT NULL,
    planned INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (project_id, grp)
  );
  CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
    grp TEXT NOT NULL, amount INTEGER NOT NULL CHECK (amount > 0),
    spent_on TEXT NOT NULL, description TEXT DEFAULT '',
    partner_id TEXT, event_id TEXT, created_by TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS kit_items (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
    label TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0,
    done_by TEXT, done_at TEXT, note TEXT DEFAULT '', sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS task_packs (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, anchor_label TEXT DEFAULT '',
    description TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS task_pack_items (
    id TEXT PRIMARY KEY, pack_id TEXT NOT NULL REFERENCES task_packs(id),
    title TEXT NOT NULL, type_code TEXT DEFAULT 'khac', assignee_role TEXT NOT NULL,
    offset_days INTEGER NOT NULL DEFAULT 0, note TEXT DEFAULT '', sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY, project_id TEXT REFERENCES projects(id),
    title TEXT NOT NULL, type_code TEXT DEFAULT 'khac', note TEXT DEFAULT '',
    assignee_role TEXT NOT NULL, assignee_id TEXT, status TEXT NOT NULL DEFAULT 'moi',
    priority INTEGER NOT NULL DEFAULT 2, due_date TEXT, moodboard_id TEXT, pack_id TEXT,
    created_by TEXT, started_at TEXT, submitted_at TEXT,
    approved_by TEXT, approved_at TEXT, completed_at TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
    author_id TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS content_items (
    id TEXT PRIMARY KEY, project_id TEXT REFERENCES projects(id),
    title TEXT NOT NULL, kind_code TEXT DEFAULT 'baiviet', channel_code TEXT DEFAULT 'facebook',
    publish_date TEXT, owner_role TEXT NOT NULL DEFAULT 'noidung', owner_id TEXT,
    status TEXT NOT NULL DEFAULT 'y', policy_checked INTEGER NOT NULL DEFAULT 0,
    policy_checked_by TEXT, policy_checked_at TEXT,
    brief TEXT DEFAULT '', body TEXT DEFAULT '', external_url TEXT DEFAULT '',
    moodboard_id TEXT, task_id TEXT, approved_by TEXT, published_at TEXT,
    created_by TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS content_checks (
    content_id TEXT NOT NULL REFERENCES content_items(id), code TEXT NOT NULL,
    checked INTEGER NOT NULL DEFAULT 0, checked_by TEXT, checked_at TEXT,
    PRIMARY KEY (content_id, code)
  );
  CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
    name TEXT NOT NULL, channel_code TEXT DEFAULT 'facebook',
    status TEXT NOT NULL DEFAULT 'chay', budget INTEGER NOT NULL DEFAULT 0,
    start_date TEXT, end_date TEXT, owner_id TEXT, note TEXT DEFAULT '',
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS campaign_daily (
    id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL REFERENCES campaigns(id),
    day TEXT NOT NULL, spend INTEGER NOT NULL DEFAULT 0,
    impressions INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0,
    leads INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0,
    deals INTEGER NOT NULL DEFAULT 0, note TEXT DEFAULT '', entered_by TEXT,
    UNIQUE (campaign_id, day)
  );
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY, project_id TEXT REFERENCES projects(id),
    name TEXT NOT NULL, event_date TEXT, start_time TEXT DEFAULT '',
    place TEXT DEFAULT '', guests_expected INTEGER DEFAULT 0, guests_actual INTEGER,
    budget INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'chuanbi',
    owner_id TEXT, note TEXT DEFAULT '', cancel_reason TEXT DEFAULT '',
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS event_checklist (
    id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id),
    label TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0,
    assignee_role TEXT DEFAULT 'sukien', due_date TEXT,
    done_by TEXT, done_at TEXT, sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS partners (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, kind_code TEXT DEFAULT 'nhathau',
    contact_name TEXT DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '',
    note TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS project_partners (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
    partner_id TEXT NOT NULL REFERENCES partners(id), job TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'dang', quote_amount INTEGER NOT NULL DEFAULT 0,
    UNIQUE (project_id, partner_id, job)
  );
  CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY, project_id TEXT REFERENCES projects(id),
    kind_code TEXT DEFAULT 'khac', ref_no TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL, summary TEXT DEFAULT '', body TEXT DEFAULT '',
    amount INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'soan',
    author_id TEXT, submitted_at TEXT, sent_up_at TEXT, decided_at TEXT,
    decision_note TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS moodboards (
    id TEXT PRIMARY KEY, project_id TEXT REFERENCES projects(id),
    title TEXT NOT NULL, description TEXT DEFAULT '', owner_id TEXT,
    archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS moodboard_items (
    id TEXT PRIMARY KEY, board_id TEXT NOT NULL REFERENCES moodboards(id),
    type TEXT NOT NULL, storage_path TEXT DEFAULT '', color_hex TEXT DEFAULT '',
    text TEXT DEFAULT '', url TEXT DEFAULT '', caption TEXT DEFAULT '',
    tags TEXT DEFAULT '', size TEXT DEFAULT 'm', sort INTEGER NOT NULL DEFAULT 0,
    created_by TEXT, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT DEFAULT '',
    title TEXT NOT NULL, body TEXT DEFAULT '', link TEXT DEFAULT '',
    entity_type TEXT DEFAULT '', entity_id TEXT DEFAULT '',
    read_at TEXT, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS activity_log (
    id TEXT PRIMARY KEY, actor_id TEXT, entity_type TEXT DEFAULT '',
    entity_id TEXT DEFAULT '', project_id TEXT, action TEXT DEFAULT '',
    summary TEXT NOT NULL, created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_tasks_status_due ON tasks(status, due_date);
  CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id);
  CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
  CREATE INDEX IF NOT EXISTS idx_content_publish ON content_items(publish_date);
  CREATE INDEX IF NOT EXISTS idx_daily_campaign_day ON campaign_daily(campaign_id, day);
  CREATE INDEX IF NOT EXISTS idx_expenses_project_grp ON expenses(project_id, grp);
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read_at);
  CREATE INDEX IF NOT EXISTS idx_comments_entity ON comments(entity_type, entity_id);
  `);
}

// ---------- Truy vấn phụ trợ ----------
export function all<T = Row>(sql: string, ...params: unknown[]): T[] {
  return getDb().prepare(sql).all(...(params as never[])) as T[];
}
export function one<T = Row>(sql: string, ...params: unknown[]): T | undefined {
  return getDb().prepare(sql).get(...(params as never[])) as T | undefined;
}
export function run(sql: string, ...params: unknown[]) {
  return getDb().prepare(sql).run(...(params as never[]));
}
export function catalog(kind: string): Array<{ code: string; label: string }> {
  return all(
    "SELECT code, label FROM catalog WHERE kind = ? AND active = 1 ORDER BY sort, label",
    kind,
  ) as Array<{ code: string; label: string }>;
}
export function catalogLabel(kind: string, code: string): string {
  const r = one<{ label: string }>(
    "SELECT label FROM catalog WHERE kind = ? AND code = ?",
    kind,
    code,
  );
  return r?.label ?? code;
}

export function logActivity(
  actorId: string | null,
  entityType: string,
  entityId: string,
  projectId: string | null,
  action: string,
  summary: string,
) {
  run(
    "INSERT INTO activity_log (id, actor_id, entity_type, entity_id, project_id, action, summary, created_at) VALUES (?,?,?,?,?,?,?,?)",
    newId(),
    actorId,
    entityType,
    entityId,
    projectId,
    action,
    summary,
    nowIso(),
  );
}

export function notify(
  userId: string | null | undefined,
  actorId: string | null,
  kind: string,
  title: string,
  body: string,
  link: string,
  entityType = "",
  entityId = "",
) {
  if (!userId || userId === actorId) return;
  run(
    "INSERT INTO notifications (id, user_id, kind, title, body, link, entity_type, entity_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
    newId(),
    userId,
    kind,
    title,
    body,
    link,
    entityType,
    entityId,
    nowIso(),
  );
}
export function notifyRole(
  role: string,
  actorId: string | null,
  kind: string,
  title: string,
  body: string,
  link: string,
  entityType = "",
  entityId = "",
) {
  const users = all<{ id: string }>(
    "SELECT id FROM users WHERE role = ? AND is_active = 1",
    role,
  );
  for (const u of users) notify(u.id, actorId, kind, title, body, link, entityType, entityId);
}
export function notifyAll(
  actorId: string | null,
  kind: string,
  title: string,
  body: string,
  link: string,
  entityType = "",
  entityId = "",
) {
  const users = all<{ id: string }>("SELECT id FROM users WHERE is_active = 1");
  for (const u of users) notify(u.id, actorId, kind, title, body, link, entityType, entityId);
}

// Ngân sách dự án: nhóm qc lấy từ số liệu chiến dịch, nhóm khác từ chi phí.
export interface BudgetRow {
  grp: string;
  planned: number;
  spent: number;
}
export function projectBudget(projectId: string): BudgetRow[] {
  const planned = all<{ grp: string; planned: number }>(
    "SELECT grp, planned FROM project_budgets WHERE project_id = ?",
    projectId,
  );
  const map = new Map(planned.map((p) => [p.grp, p.planned]));
  const qc = one<{ s: number }>(
    `SELECT COALESCE(SUM(cd.spend),0) AS s FROM campaign_daily cd
     JOIN campaigns c ON c.id = cd.campaign_id WHERE c.project_id = ?`,
    projectId,
  );
  return ["qc", "th", "sx", "sk", "bc"].map((grp) => {
    let spent = 0;
    if (grp === "qc") spent = qc?.s ?? 0;
    else {
      const r = one<{ s: number }>(
        "SELECT COALESCE(SUM(amount),0) AS s FROM expenses WHERE project_id = ? AND grp = ?",
        projectId,
        grp,
      );
      spent = r?.s ?? 0;
    }
    return { grp, planned: map.get(grp) ?? 0, spent };
  });
}

export function campaignTotals(campaignId: string) {
  const r = one<{
    spend: number; impressions: number; clicks: number;
    leads: number; visits: number; deals: number;
  }>(
    `SELECT COALESCE(SUM(spend),0) spend, COALESCE(SUM(impressions),0) impressions,
     COALESCE(SUM(clicks),0) clicks, COALESCE(SUM(leads),0) leads,
     COALESCE(SUM(visits),0) visits, COALESCE(SUM(deals),0) deals
     FROM campaign_daily WHERE campaign_id = ?`,
    campaignId,
  );
  return r ?? { spend: 0, impressions: 0, clicks: 0, leads: 0, visits: 0, deals: 0 };
}

// ---------- Dữ liệu mẫu ----------
export const DEMO_PASSWORD = "Marketing@2026";
export const DEMO_USERS = [
  { name: "Nguyễn Văn Trưởng", email: "truongphong@phongmarketing.local", role: "truongphong" },
  { name: "Trần Thu Hằng", email: "digital@phongmarketing.local", role: "digital" },
  { name: "Lê Minh Anh", email: "noidung@phongmarketing.local", role: "noidung" },
  { name: "Phạm Quốc Bảo", email: "thietke@phongmarketing.local", role: "thietke" },
  { name: "Hoàng Đức Huy", email: "dungphim@phongmarketing.local", role: "dungphim" },
  { name: "Vũ Thanh Mai", email: "tonghop@phongmarketing.local", role: "tonghop" },
  { name: "Đỗ Khánh Linh", email: "sukien@phongmarketing.local", role: "sukien" },
];

const CATALOG: Record<string, Array<[string, string]>> = {
  task_type: [
    ["thietke", "Thiết kế"], ["video", "Dựng phim"], ["viet", "Viết nội dung"],
    ["qc", "Chạy quảng cáo"], ["web", "Trang web dự án"], ["sukien", "Sự kiện"],
    ["baocao", "Báo cáo"], ["nghiencuu", "Nghiên cứu thị trường"], ["khac", "Khác"],
  ],
  content_kind: [
    ["baiviet", "Bài viết"], ["kichban", "Kịch bản video"], ["anh", "Ảnh"],
    ["video", "Video ngắn"], ["baibao", "Bài báo"], ["thu", "Thư gửi khách"],
  ],
  channel: [
    ["facebook", "Facebook"], ["tiktok", "TikTok"], ["zalo", "Zalo"],
    ["google", "Google"], ["web", "Trang web dự án"], ["bao", "Báo chí"],
    ["email", "Thư điện tử"],
  ],
  partner_kind: [
    ["nhathau", "Nhà thầu sự kiện"], ["sanxuat", "Đơn vị sản xuất ảnh, phim"],
    ["web", "Nhà cung cấp trang web"], ["sabanao", "Sa bàn ảo"],
    ["bao", "Báo chí"], ["kol", "Người có ảnh hưởng"], ["in", "In ấn"],
  ],
  proposal_kind: [
    ["kehoach", "Kế hoạch"], ["ngansach", "Đề xuất ngân sách"],
    ["sukien", "Sự kiện"], ["khac", "Khác"],
  ],
  kit_template: [
    ["bang-gia", "Bảng giá và chính sách"],
    ["to-roi", "Tờ rơi và ấn phẩm giới thiệu"],
    ["anh-phoi-canh", "Ảnh phối cảnh"],
    ["video-gioi-thieu", "Video giới thiệu"],
    ["trang-web", "Trang web dự án"],
    ["sa-ban-ao", "Sa bàn ảo hoặc tham quan 360 độ"],
    ["tai-lieu-kinh-doanh", "Tài liệu cho nhân viên kinh doanh"],
    ["bien-hieu", "Biển hiệu"],
    ["bo-nhan-dien", "Bộ nhận diện dự án"],
    ["thong-diep", "Thông điệp và bộ kịch bản video mẫu"],
  ],
  policy_check: [
    ["gia-chinh-sach", "Không nêu giá hay chính sách chưa được chủ đầu tư duyệt"],
    ["tu-han-che", "Không dùng từ bị nền tảng hạn chế"],
    ["phap-ly", "Thông tin pháp lý đúng với hồ sơ đã duyệt"],
    ["kenh-dang-ky", "Kênh đăng đã được chủ đầu tư đăng ký"],
    ["ban-quyen", "Hình ảnh, nhạc có quyền sử dụng"],
  ],
};

const PACKS: Array<{
  name: string; anchor: string; desc: string;
  items: Array<[string, string, string, number]>;
}> = [
  {
    name: "Chuẩn bị mở bán", anchor: "Ngày mở bán",
    desc: "Các việc chính từ lúc chuẩn bị đến ngày mở bán.",
    items: [
      ["Nghiên cứu thị trường và đối thủ", "nghiencuu", "tonghop", -90],
      ["Kế hoạch truyền thông tổng thể", "baocao", "tonghop", -75],
      ["Bộ nhận diện dự án", "thietke", "thietke", -70],
      ["Thông điệp và kịch bản video mẫu", "viet", "noidung", -60],
      ["Trang web dự án", "web", "digital", -45],
      ["Ảnh phối cảnh và ấn phẩm", "thietke", "thietke", -40],
      ["Video giới thiệu", "video", "dungphim", -30],
      ["Bảng giá và chính sách gửi chủ đầu tư duyệt", "baocao", "tonghop", -21],
      ["Chiến dịch quảng cáo trước mở bán", "qc", "digital", -14],
      ["Bộ công cụ bán hàng bàn giao kinh doanh", "baocao", "tonghop", -7],
    ],
  },
  {
    name: "Tổ chức sự kiện", anchor: "Ngày sự kiện",
    desc: "Các việc chuẩn bị cho một sự kiện mở bán hoặc tri ân.",
    items: [
      ["Chốt chương trình và địa điểm", "sukien", "sukien", -45],
      ["Chốt đối tác", "sukien", "sukien", -35],
      ["Thiết kế nhận diện sự kiện", "thietke", "thietke", -28],
      ["Kịch bản chương trình", "viet", "noidung", -21],
      ["Gửi lời mời khách", "sukien", "sukien", -14],
      ["Chạy quảng cáo sự kiện", "qc", "digital", -10],
      ["Tổng duyệt", "sukien", "sukien", -2],
      ["Báo cáo sau sự kiện", "baocao", "tonghop", 5],
    ],
  },
  {
    name: "Việc hằng tuần", anchor: "Thứ Hai của tuần",
    desc: "Việc lặp lại mỗi tuần của phòng.",
    items: [
      ["Kiểm tra số liệu quảng cáo tuần trước", "qc", "digital", 0],
      ["Cập nhật lịch nội dung tuần", "viet", "noidung", 0],
      ["Rà ngân sách và chi phí", "baocao", "tonghop", 3],
      ["Họp phòng và chốt việc tuần sau", "khac", "truongphong", 4],
    ],
  },
  {
    name: "Truyền thông 60 ngày", anchor: "Ngày mở bán",
    desc: "Chuỗi nội dung 60 ngày quanh đợt mở bán.",
    items: [
      ["Ra mắt thông điệp", "viet", "noidung", -60],
      ["Loạt bài giới thiệu đợt 1", "viet", "noidung", -50],
      ["Loạt bài giới thiệu đợt 2", "viet", "noidung", -40],
      ["Chuỗi video ngắn", "video", "dungphim", -40],
      ["Loạt bài giới thiệu đợt 3", "viet", "noidung", -30],
      ["Loạt ảnh tiến độ và tiện ích", "thietke", "thietke", -30],
      ["Đợt quảng cáo tăng tốc", "qc", "digital", -14],
      ["Bài tổng kết đợt mở bán", "viet", "noidung", 7],
    ],
  },
];

function seedIfEmpty(d: Database.Database) {
  const count = d.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number };
  if (count.c > 0) return;
  const today = todayIso();
  const ts = nowIso();
  const tx = d.transaction(() => {
    // Danh mục
    const insCat = d.prepare(
      "INSERT OR IGNORE INTO catalog (kind, code, label, sort) VALUES (?,?,?,?)",
    );
    for (const [kind, items] of Object.entries(CATALOG)) {
      items.forEach(([code, label], i) => insCat.run(kind, code, label, i));
    }
    // Người dùng demo, mỗi vai trò một tài khoản
    const userId: Record<string, string> = {};
    const insUser = d.prepare(
      `INSERT INTO users (id, full_name, email, password_hash, role, phone, is_active, must_change_password, created_at, updated_at)
       VALUES (?,?,?,?,?,?,1,0,?,?)`,
    );
    for (const u of DEMO_USERS) {
      const id = newId();
      userId[u.role] = id;
      insUser.run(id, u.name, u.email, hashPassword(DEMO_PASSWORD), u.role, "", ts, ts);
    }
    const tp = userId.truongphong;
    // Gói việc mẫu
    const packIds: string[] = [];
    for (const p of PACKS) {
      const pid = newId();
      packIds.push(pid);
      d.prepare("INSERT INTO task_packs (id, name, anchor_label, description) VALUES (?,?,?,?)")
        .run(pid, p.name, p.anchor, p.desc);
      p.items.forEach(([title, type, role, offset], i) => {
        d.prepare(
          "INSERT INTO task_pack_items (id, pack_id, title, type_code, assignee_role, offset_days, sort) VALUES (?,?,?,?,?,?,?)",
        ).run(newId(), pid, title, type, role, offset, i);
      });
    }
    // Ba dự án mẫu, tên trung tính, ba giai đoạn khác nhau
    const projects = [
      {
        name: "Khu căn hộ An Bình", slug: "khu-can-ho-an-binh",
        developer: "Chủ đầu tư mẫu A", location: "Quận mẫu, TP. Hồ Chí Minh",
        phase: "mban", plan: "da_duyet", launch: addDays(today, 21),
        budgets: { qc: 900_000_000, th: 250_000_000, sx: 180_000_000, sk: 300_000_000, bc: 120_000_000 },
        kitDone: 7,
      },
      {
        name: "Khu nhà phố Sông Xanh", slug: "khu-nha-pho-song-xanh",
        developer: "Chủ đầu tư mẫu B", location: "Thành phố mẫu, Đồng Nai",
        phase: "chuanbi", plan: "cho_duyet", launch: addDays(today, 75),
        budgets: { qc: 600_000_000, th: 200_000_000, sx: 150_000_000, sk: 200_000_000, bc: 80_000_000 },
        kitDone: 3,
      },
      {
        name: "Tòa nhà văn phòng Trung Tâm", slug: "toa-nha-van-phong-trung-tam",
        developer: "Chủ đầu tư mẫu C", location: "Quận mẫu, TP. Hồ Chí Minh",
        phase: "vanhanh", plan: "da_duyet", launch: addDays(today, -180),
        budgets: { qc: 300_000_000, th: 100_000_000, sx: 60_000_000, sk: 80_000_000, bc: 50_000_000 },
        kitDone: 10,
      },
    ];
    const projectIds: string[] = [];
    for (const p of projects) {
      const id = newId();
      projectIds.push(id);
      d.prepare(
        `INSERT INTO projects (id, name, slug, developer, location, description, phase, plan_state, launch_date, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        id, p.name, p.slug, p.developer, p.location,
        "Dự án mẫu dùng cho dữ liệu minh họa của đồ án.",
        p.phase, p.plan, p.launch, tp, ts, ts,
      );
      for (const [grp, planned] of Object.entries(p.budgets)) {
        d.prepare("INSERT INTO project_budgets (project_id, grp, planned) VALUES (?,?,?)")
          .run(id, grp, planned);
      }
      CATALOG.kit_template.forEach(([, label], i) => {
        const done = i < p.kitDone ? 1 : 0;
        d.prepare(
          "INSERT INTO kit_items (id, project_id, label, done, done_by, done_at, sort) VALUES (?,?,?,?,?,?,?)",
        ).run(newId(), id, label, done, done ? userId.tonghop : null, done ? ts : null, i);
      });
    }
    const [p1, p2, p3] = projectIds;
    // Chi phí mẫu (nhóm quảng cáo số lấy từ chiến dịch nên không ghi ở đây)
    const expenses: Array<[string, string, number, number, string]> = [
      [p1, "th", 96_000_000, -20, "Thiết kế và in ấn phẩm giới thiệu đợt mở bán"],
      [p1, "th", 132_000_000, -9, "Biển hiệu nhà mẫu và khu vực dự án"],
      [p1, "sx", 74_000_000, -15, "Chụp ảnh và quay phim tiện ích"],
      [p1, "bc", 45_000_000, -6, "Bài viết giới thiệu trên báo điện tử"],
      [p2, "th", 58_000_000, -12, "Bộ nhận diện dự án giai đoạn chuẩn bị"],
      [p2, "sx", 41_000_000, -8, "Ảnh phối cảnh đợt đầu"],
      [p3, "th", 36_000_000, -25, "Ấn phẩm cho thuê văn phòng"],
      [p3, "bc", 18_000_000, -11, "Bài viết về tiện ích tòa nhà"],
    ];
    for (const [pid, grp, amount, offset, desc] of expenses) {
      d.prepare(
        `INSERT INTO expenses (id, project_id, grp, amount, spent_on, description, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
      ).run(newId(), pid, grp, amount, addDays(today, offset), desc, userId.tonghop, ts, ts);
    }
    // Đối tác
    const partners: Array<[string, string, string, string]> = [
      ["Công ty sự kiện mẫu", "nhathau", "Nguyễn Thị Lan", "0900 000 001"],
      ["Xưởng sản xuất phim mẫu", "sanxuat", "Trần Văn Nam", "0900 000 002"],
      ["Đơn vị trang web mẫu", "web", "Lê Thu Hà", "0900 000 003"],
      ["Báo điện tử mẫu", "bao", "Phạm Minh Tuấn", "0900 000 004"],
      ["Xưởng in mẫu", "in", "Hoàng Văn Đức", "0900 000 005"],
    ];
    const partnerIds: string[] = [];
    for (const [name, kind, contact, phone] of partners) {
      const id = newId();
      partnerIds.push(id);
      d.prepare(
        `INSERT INTO partners (id, name, kind_code, contact_name, phone, email, note, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?, ?,?)`,
      ).run(id, name, kind, contact, phone, "", "Đối tác mẫu cho dữ liệu minh họa.", ts, ts);
    }
    const pp: Array<[string, number, string, string, number]> = [
      [p1, 0, "Tổ chức lễ mở bán", "dang", 280_000_000],
      [p1, 1, "Quay phim giới thiệu", "dang", 95_000_000],
      [p1, 3, "Bài viết giới thiệu dự án", "dang", 60_000_000],
      [p2, 2, "Trang web dự án", "cho", 120_000_000],
      [p2, 4, "In ấn phẩm giới thiệu", "dang", 48_000_000],
    ];
    for (const [pid, idx, job, status, quote] of pp) {
      d.prepare(
        "INSERT INTO project_partners (id, project_id, partner_id, job, status, quote_amount) VALUES (?,?,?,?,?,?)",
      ).run(newId(), pid, partnerIds[idx], job, status, quote);
    }
    // Moodboard mẫu
    const boardId = newId();
    d.prepare(
      `INSERT INTO moodboards (id, project_id, title, description, owner_id, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?)`,
    ).run(boardId, p1, "Hướng hình ảnh mở bán An Bình",
      "Bảng cảm hứng mẫu: màu, ghi chú và ảnh tham khảo cho đợt mở bán.",
      userId.thietke, ts, ts);
    const boardItems: Array<[string, string, string, string, string]> = [
      ["color", "#0B6E6E", "", "Màu nhấn chính", "màu,nhận diện"],
      ["color", "#E1F3F1", "", "Màu nền nhẹ", "màu"],
      ["color", "#F2C14E", "", "Màu điểm nhấn ấm", "màu"],
      ["note", "", "Ảnh chụp buổi sáng, nhiều cây xanh, tránh góc chụp quá rộng làm loãng chủ thể.", "Ghi chú chụp ảnh", "ảnh"],
      ["note", "", "Chữ trên ấn phẩm giữ ngắn, mỗi mặt một thông điệp chính.", "Ghi chú ấn phẩm", "ấn phẩm"],
      ["image", "", "/mau/mau-1.svg", "Ảnh mẫu minh họa 1", "ảnh mẫu"],
      ["image", "", "/mau/mau-2.svg", "Ảnh mẫu minh họa 2", "ảnh mẫu"],
      ["link", "", "https://example.com", "Trang tham khảo mẫu", "tham khảo"],
    ];
    boardItems.forEach(([type, color, pathOrText, caption, tags], i) => {
      d.prepare(
        `INSERT INTO moodboard_items (id, board_id, type, storage_path, color_hex, text, url, caption, tags, size, sort, created_by, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        newId(), boardId, type,
        type === "image" ? pathOrText : "",
        type === "color" ? color : "",
        type === "note" ? pathOrText : "",
        type === "link" ? pathOrText : "",
        caption, tags, i % 3 === 0 ? "l" : "m", i, userId.thietke, ts,
      );
    });
    // Công việc mẫu: đủ 4 trạng thái, có quá hạn và chưa có người
    const tasks: Array<{
      title: string; project: string | null; type: string; role: string;
      assignee: string | null; status: string; priority: number; dueOffset: number; note: string;
    }> = [
      { title: "Thiết kế tờ rơi mở bán đợt 2", project: p1, type: "thietke", role: "thietke", assignee: userId.thietke, status: "dang", priority: 1, dueOffset: 1, note: "Theo hướng hình ảnh trên bảng cảm hứng." },
      { title: "Viết bài giới thiệu tiện ích hồ bơi", project: p1, type: "viet", role: "noidung", assignee: userId.noidung, status: "duyet", priority: 2, dueOffset: 0, note: "Đã soát quy định, chờ trưởng phòng duyệt." },
      { title: "Nhập số liệu quảng cáo hôm qua", project: p1, type: "qc", role: "digital", assignee: userId.digital, status: "moi", priority: 1, dueOffset: -1, note: "Việc quá hạn mẫu để kiểm tra cảnh báo." },
      { title: "Dựng video ngắn giới thiệu nhà mẫu", project: p1, type: "video", role: "dungphim", assignee: null, status: "moi", priority: 2, dueOffset: 4, note: "Giao cho vị trí dựng phim, chưa có người nhận." },
      { title: "Rà ngân sách quý và báo cáo chênh lệch", project: p1, type: "baocao", role: "tonghop", assignee: userId.tonghop, status: "dang", priority: 2, dueOffset: 3, note: "" },
      { title: "Chốt danh sách khách mời lễ mở bán", project: p1, type: "sukien", role: "sukien", assignee: userId.sukien, status: "dang", priority: 1, dueOffset: 2, note: "" },
      { title: "Kế hoạch truyền thông tổng thể Sông Xanh", project: p2, type: "baocao", role: "tonghop", assignee: userId.tonghop, status: "duyet", priority: 2, dueOffset: -2, note: "Chờ duyệt, đã quá hạn mẫu." },
      { title: "Trang web dự án Sông Xanh bản đầu", project: p2, type: "web", role: "digital", assignee: null, status: "moi", priority: 3, dueOffset: 10, note: "Chưa có người nhận." },
      { title: "Ảnh phối cảnh đợt đầu đã bàn giao", project: p2, type: "thietke", role: "thietke", assignee: userId.thietke, status: "xong", priority: 2, dueOffset: -5, note: "" },
      { title: "Bài viết cho thuê văn phòng Trung Tâm", project: p3, type: "viet", role: "noidung", assignee: userId.noidung, status: "xong", priority: 3, dueOffset: -3, note: "" },
      { title: "Họp phòng và chốt việc tuần sau", project: null, type: "khac", role: "truongphong", assignee: tp, status: "moi", priority: 2, dueOffset: 5, note: "Việc chung cả phòng." },
      { title: "Kiểm tra số liệu quảng cáo tuần trước", project: p1, type: "qc", role: "digital", assignee: userId.digital, status: "dang", priority: 2, dueOffset: 0, note: "" },
    ];
    const taskIds: string[] = [];
    for (const t of tasks) {
      const id = newId();
      taskIds.push(id);
      d.prepare(
        `INSERT INTO tasks (id, project_id, title, type_code, note, assignee_role, assignee_id, status, priority, due_date, moodboard_id, created_by, started_at, submitted_at, approved_by, approved_at, completed_at, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        id, t.project, t.title, t.type, t.note, t.role, t.assignee, t.status,
        t.priority, addDays(today, t.dueOffset),
        t.title.startsWith("Thiết kế tờ rơi") ? boardId : null,
        tp,
        t.status !== "moi" ? ts : null,
        t.status === "duyet" || t.status === "xong" ? ts : null,
        t.status === "xong" ? tp : null,
        t.status === "xong" ? ts : null,
        t.status === "xong" ? ts : null,
        ts, ts,
      );
    }
    // Bình luận mẫu
    d.prepare("INSERT INTO comments (id, entity_type, entity_id, author_id, body, created_at) VALUES (?,?,?,?,?,?)")
      .run(newId(), "task", taskIds[0], tp, "Ưu tiên mặt trước tờ rơi, thông điệp chính để lớn.", ts);
    d.prepare("INSERT INTO comments (id, entity_type, entity_id, author_id, body, created_at) VALUES (?,?,?,?,?,?)")
      .run(newId(), "task", taskIds[0], userId.thietke, "Đã nhận, bản đầu gửi trong hôm nay.", ts);
    // Bài đăng mẫu
    const contents: Array<{
      title: string; project: string; kind: string; channel: string;
      offset: number; status: string; checked: number;
    }> = [
      { title: "Giới thiệu tiện ích hồ bơi và công viên", project: p1, kind: "baiviet", channel: "facebook", offset: 1, status: "duyet", checked: 5 },
      { title: "Video ngắn tham quan nhà mẫu", project: p1, kind: "video", channel: "tiktok", offset: 3, status: "lam", checked: 3 },
      { title: "Ảnh tiến độ xây dựng tháng này", project: p1, kind: "anh", channel: "facebook", offset: -2, status: "dang", checked: 5 },
      { title: "Ý tưởng loạt bài về khu vực Sông Xanh", project: p2, kind: "baiviet", channel: "facebook", offset: 7, status: "y", checked: 0 },
      { title: "Thư mời tham dự lễ mở bán", project: p1, kind: "thu", channel: "email", offset: 5, status: "lam", checked: 5 },
    ];
    for (const c of contents) {
      const id = newId();
      const policy = c.checked >= 5 ? 1 : 0;
      d.prepare(
        `INSERT INTO content_items (id, project_id, title, kind_code, channel_code, publish_date, owner_role, owner_id, status, policy_checked, policy_checked_by, policy_checked_at, brief, body, approved_by, published_at, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        id, c.project, c.title, c.kind, c.channel, addDays(today, c.offset),
        "noidung", userId.noidung, c.status, policy,
        policy ? userId.noidung : null, policy ? ts : null,
        "Yêu cầu công việc mẫu cho bài đăng minh họa.",
        "Nội dung bài mẫu. Phần này do người làm bài soạn trước khi gửi duyệt.",
        c.status === "dang" ? tp : null,
        c.status === "dang" ? ts : null,
        userId.noidung, ts, ts,
      );
      CATALOG.policy_check.forEach(([code], i) => {
        d.prepare(
          "INSERT INTO content_checks (content_id, code, checked, checked_by, checked_at) VALUES (?,?,?,?,?)",
        ).run(id, code, i < c.checked ? 1 : 0, i < c.checked ? userId.noidung : null, i < c.checked ? ts : null);
      });
    }
    // Chiến dịch mẫu với 14 ngày số liệu
    const campaigns = [
      {
        name: "Quảng cáo mở bán An Bình trên Facebook", project: p1, channel: "facebook",
        budget: 450_000_000, status: "chay", baseSpend: 8_500_000, baseLeads: 42,
      },
      {
        name: "Quảng cáo tìm kiếm Google cho An Bình", project: p1, channel: "google",
        budget: 250_000_000, status: "chay", baseSpend: 5_200_000, baseLeads: 26,
      },
    ];
    for (const c of campaigns) {
      const id = newId();
      d.prepare(
        `INSERT INTO campaigns (id, project_id, name, channel_code, status, budget, start_date, end_date, owner_id, note, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(id, c.project, c.name, c.channel, c.status, c.budget,
        addDays(today, -20), addDays(today, 25), userId.digital,
        "Chiến dịch mẫu, số liệu minh họa.", ts, ts);
      // Số liệu xác định theo công thức cố định để kiểm tra lại được, không ngẫu nhiên.
      for (let i = 13; i >= 0; i--) {
        const dayIndex = 13 - i;
        const spend = c.baseSpend + ((dayIndex * 37) % 9) * 420_000;
        const impressions = Math.round(spend / 145);
        const clicks = Math.round(impressions * 0.018) + (dayIndex % 5) * 7;
        const leads = c.baseLeads + ((dayIndex * 13) % 11) - 3;
        const visits = Math.max(0, Math.round(leads * 0.32) + (dayIndex % 3) - 1);
        const deals = dayIndex % 4 === 0 ? 1 : dayIndex % 7 === 0 ? 2 : 0;
        d.prepare(
          `INSERT INTO campaign_daily (id, campaign_id, day, spend, impressions, clicks, leads, visits, deals, entered_by)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
        ).run(newId(), id, addDays(today, -i), spend, impressions, clicks,
          leads, Math.min(visits, leads), Math.min(deals, visits), userId.digital);
      }
    }
    // Sự kiện mẫu + danh sách chuẩn bị + chi phí sự kiện
    const eventId = newId();
    d.prepare(
      `INSERT INTO events (id, project_id, name, event_date, start_time, place, guests_expected, budget, status, owner_id, note, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(eventId, p1, "Lễ mở bán Khu căn hộ An Bình", addDays(today, 14),
      "08:30", "Nhà mẫu dự án mẫu", 300, 300_000_000, "chuanbi",
      userId.sukien, "Sự kiện mẫu cho dữ liệu minh họa.", ts, ts);
    const checklist: Array<[string, string, number, number]> = [
      ["Chốt chương trình và địa điểm", "sukien", -7, 1],
      ["Chốt đối tác tổ chức", "sukien", -5, 1],
      ["Thiết kế nhận diện sự kiện", "thietke", 3, 0],
      ["Kịch bản chương trình", "noidung", 5, 0],
      ["Gửi lời mời khách", "sukien", 7, 0],
      ["Tổng duyệt trước sự kiện", "sukien", 12, 0],
    ];
    checklist.forEach(([label, role, offset, done], i) => {
      d.prepare(
        `INSERT INTO event_checklist (id, event_id, label, done, assignee_role, due_date, done_by, done_at, sort)
         VALUES (?,?,?,?,?,?,?,?,?)`,
      ).run(newId(), eventId, label, done, role, addDays(today, offset),
        done ? userId.sukien : null, done ? ts : null, i);
    });
    d.prepare(
      `INSERT INTO expenses (id, project_id, grp, amount, spent_on, description, partner_id, event_id, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(newId(), p1, "sk", 85_000_000, addDays(today, -4),
      "Đặt cọc tổ chức lễ mở bán", partnerIds[0], eventId, userId.sukien, ts, ts);
    d.prepare(
      `INSERT INTO expenses (id, project_id, grp, amount, spent_on, description, partner_id, event_id, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(newId(), p1, "sk", 42_000_000, addDays(today, -2),
      "Âm thanh, ánh sáng và sân khấu", partnerIds[0], eventId, userId.sukien, ts, ts);
    // Tờ trình mẫu
    const year = Number(today.slice(0, 4));
    d.prepare(
      `INSERT INTO proposals (id, project_id, kind_code, ref_no, title, summary, body, amount, status, author_id, submitted_at, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(newId(), p2, "kehoach", `TT-${year}-001`,
      "Kế hoạch truyền thông Khu nhà phố Sông Xanh",
      "Đề xuất kế hoạch truyền thông giai đoạn chuẩn bị mở bán.",
      "Nội dung tờ trình mẫu.\n\nMục tiêu, ngân sách và lịch triển khai được trình bày tại đây để cấp trên xem xét.",
      1_230_000_000, "cho_truong_phong", userId.tonghop, ts, ts, ts);
    d.prepare(
      `INSERT INTO proposals (id, project_id, kind_code, ref_no, title, summary, body, amount, status, author_id, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(newId(), p1, "ngansach", `TT-${year}-002`,
      "Đề xuất bổ sung ngân sách sự kiện mở bán",
      "Đề xuất bổ sung ngân sách cho lễ mở bán do tăng số khách dự kiến.",
      "Nội dung tờ trình mẫu đang soạn.", 90_000_000, "soan", userId.sukien, ts, ts);
    // Thông báo và nhật ký mẫu
    const notif = (
      userId_: string, kind: string, title: string, body: string, link: string,
    ) => {
      d.prepare(
        `INSERT INTO notifications (id, user_id, kind, title, body, link, created_at)
         VALUES (?,?,?,?,?,?,?)`,
      ).run(newId(), userId_, kind, title, body, link, ts);
    };
    notif(tp, "task", "Việc chờ duyệt: Viết bài giới thiệu tiện ích hồ bơi", "", "/viec");
    notif(tp, "content", "Bài chờ duyệt: Giới thiệu tiện ích hồ bơi và công viên", "", "/noi-dung");
    notif(tp, "proposal", `Tờ trình chờ: TT-${year}-001`, "Kế hoạch truyền thông Khu nhà phố Sông Xanh", "/to-trinh");
    notif(userId.digital, "task", "Bạn có việc mới: Nhập số liệu quảng cáo hôm qua", "", "/viec");
    notif(userId.dungphim, "task", "Có việc mới cho Dựng phim: Dựng video ngắn giới thiệu nhà mẫu", "", "/viec");
    const log = (actor: string, type: string, summary: string, project: string | null) => {
      d.prepare(
        `INSERT INTO activity_log (id, actor_id, entity_type, entity_id, project_id, action, summary, created_at)
         VALUES (?,?,?,?,?,?,?,?)`,
      ).run(newId(), actor, type, "", project, "seed", summary, ts);
    };
    log(tp, "project", "Tạo dữ liệu mẫu: 3 dự án, 12 công việc, 2 chiến dịch.", p1);
    log(userId.noidung, "content", "Gửi duyệt bài: Giới thiệu tiện ích hồ bơi và công viên", p1);
    log(userId.tonghop, "proposal", `Gửi tờ trình TT-${year}-001 lên trưởng phòng`, p2);
  });
  tx();
}
