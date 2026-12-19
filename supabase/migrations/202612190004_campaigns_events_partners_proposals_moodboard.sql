-- 202612190004_campaigns_events_partners_proposals_moodboard.sql
-- Chiến dịch, sự kiện, đối tác, tờ trình, moodboard, thông báo, nhật ký
-- (spec mục 5). Cuối file bổ sung các khóa ngoại trỏ tới bảng tạo ở file này.

-- ---------------------------------------------------------------------------
-- Chiến dịch quảng cáo và số liệu theo ngày.
-- leads: khách để lại thông tin; visits: khách đến xem/tư vấn;
-- deals: đặt chỗ hoặc đặt cọc.
-- ---------------------------------------------------------------------------
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  channel_code text,              -- catalog.code của kind = 'channel'
  status public.campaign_status not null default 'chay',
  budget bigint not null default 0 check (budget >= 0),
  start_date date not null default current_date,
  end_date date,
  owner_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
comment on table public.campaigns is 'Chiến dịch quảng cáo theo dự án và kênh';

create index campaigns_project_idx on public.campaigns (project_id, status);
create index campaigns_owner_idx on public.campaigns (owner_id);

create table public.campaign_daily (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  day date not null,
  spend bigint not null default 0 check (spend >= 0),
  impressions int not null default 0 check (impressions >= 0),
  clicks int not null default 0 check (clicks >= 0),
  leads int not null default 0 check (leads >= 0),
  visits int not null default 0 check (visits >= 0),
  deals int not null default 0 check (deals >= 0),
  note text,
  entered_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, day)
);
comment on table public.campaign_daily is 'Số liệu quảng cáo theo ngày; duy nhất (campaign_id, day)';

create index campaign_daily_day_idx on public.campaign_daily (day);
create index campaign_daily_entered_by_idx on public.campaign_daily (entered_by);

-- ---------------------------------------------------------------------------
-- Sự kiện và danh sách chuẩn bị. Chi phí thực tế lấy từ expenses.event_id.
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  event_date date,
  start_time time,
  place text,
  guests_expected int check (guests_expected is null or guests_expected >= 0),
  guests_actual int check (guests_actual is null or guests_actual >= 0),
  budget bigint not null default 0 check (budget >= 0),
  status public.event_status not null default 'chuanbi',
  owner_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.events is 'Sự kiện của dự án; hủy sự kiện ghi lý do thành bình luận';

create index events_project_idx on public.events (project_id, event_date);
create index events_owner_idx on public.events (owner_id);

create table public.event_checklist (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  label text not null,
  done boolean not null default false,
  assignee_role public.app_role,
  due_date date,
  done_by uuid references public.profiles (id) on delete set null,
  done_at timestamptz,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.event_checklist is 'Mục chuẩn bị của sự kiện';

create index event_checklist_event_idx on public.event_checklist (event_id, sort);
create index event_checklist_done_by_idx on public.event_checklist (done_by);

-- ---------------------------------------------------------------------------
-- Đối tác. Một đối tác làm nhiều việc cho nhiều dự án (project_partners).
-- Đối tác đã có chi phí thì không xóa được (expenses.partner_id restrict),
-- chỉ chuyển active = false.
-- ---------------------------------------------------------------------------
create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind_code text,                 -- catalog.code của kind = 'partner_kind'
  contact_name text,
  phone text,
  email text,
  note text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.partners is 'Đối tác/nhà cung cấp của phòng marketing';

create index partners_kind_idx on public.partners (kind_code) where active;

create table public.project_partners (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  partner_id uuid not null references public.partners (id) on delete cascade,
  job text,                       -- công việc đảm nhận
  status public.partner_status not null default 'dang',
  quote_amount bigint check (quote_amount is null or quote_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.project_partners is 'Đối tác tham gia dự án, kèm công việc và giá báo';

create index project_partners_project_idx on public.project_partners (project_id);
create index project_partners_partner_idx on public.project_partners (partner_id);

-- ---------------------------------------------------------------------------
-- Tờ trình. ref_no (số hiệu TT-yyyy-nnn) sinh bằng trigger proposals_guard,
-- duy nhất. Tờ trình loại kế hoạch (kind_code = 'kehoach') được duyệt thì
-- projects.plan_state thành da_duyet (trigger proposals_sync).
-- ---------------------------------------------------------------------------
create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind_code text,                 -- catalog.code của kind = 'proposal_kind'
  ref_no text unique,
  title text not null,
  summary text,
  body text,                      -- nội dung soạn bằng Markdown
  amount bigint check (amount is null or amount >= 0),
  status public.proposal_status not null default 'soan',
  author_id uuid not null references public.profiles (id) on delete restrict default auth.uid(),
  submitted_at timestamptz,
  sent_up_at timestamptz,
  decided_at timestamptz,
  decision_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'khong_duyet' or btrim(coalesce(decision_note, '')) <> '')
);
comment on table public.proposals is 'Tờ trình; không duyệt bắt buộc có decision_note';

create index proposals_project_idx on public.proposals (project_id, status);
create index proposals_author_idx on public.proposals (author_id);

-- ---------------------------------------------------------------------------
-- Moodboard (bảng cảm hứng). project_id trống là bảng chung của phòng.
-- Ảnh nằm trong Storage bucket moodboards, đường dẫn board_id/tên-tệp.
-- ---------------------------------------------------------------------------
create table public.moodboards (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete set null,
  title text not null,
  description text,
  owner_id uuid not null references public.profiles (id) on delete restrict default auth.uid(),
  cover_path text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.moodboards is 'Bảng cảm hứng gắn dự án, việc hoặc bài đăng';

create index moodboards_project_idx on public.moodboards (project_id) where not archived;
create index moodboards_owner_idx on public.moodboards (owner_id);

create table public.moodboard_items (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.moodboards (id) on delete cascade,
  type public.board_item_type not null,
  storage_path text,
  color_hex text,
  text text check (text is null or char_length(text) <= 500),
  url text,
  caption text,
  tags text[] not null default '{}',
  size text not null default 'm' check (size in ('s', 'm', 'l')),
  sort numeric not null default 0,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Kiểm tra theo loại mục (spec mục 5)
  check (type <> 'image' or storage_path is not null),
  check (type <> 'color' or color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  check (type <> 'note' or btrim(coalesce(text, '')) <> ''),
  check (type <> 'link' or url like 'https://%')
);
comment on table public.moodboard_items is 'Mục trong moodboard: ảnh, màu, ghi chú, liên kết';

create index moodboard_items_board_idx on public.moodboard_items (board_id, sort);
create index moodboard_items_created_by_idx on public.moodboard_items (created_by);
create index moodboard_items_tags_idx on public.moodboard_items using gin (tags);

-- ---------------------------------------------------------------------------
-- Thông báo: chỉ chủ sở hữu đọc/đánh dấu đã đọc; chỉ ghi qua hàm notify().
-- dedupe_key chống trùng cho thông báo định kỳ (daily_digest, ngưỡng ngân sách).
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  dedupe_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.notifications is 'Thông báo trong ứng dụng; ghi qua notify()/notify_role()';

create unique index notifications_dedupe_idx
  on public.notifications (user_id, kind, entity_id, dedupe_key)
  where dedupe_key is not null;
create index notifications_user_read_idx on public.notifications (user_id, read_at, created_at desc);

-- ---------------------------------------------------------------------------
-- Nhật ký hoạt động: chỉ ghi qua trigger log_activity, chỉ trưởng phòng đọc.
-- Bảng chỉ thêm dòng nên không có updated_at.
-- ---------------------------------------------------------------------------
create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  entity_type text not null,      -- tên bảng, ví dụ 'tasks', 'projects'
  entity_id uuid,
  project_id uuid references public.projects (id) on delete set null,
  action text not null check (action in ('insert', 'update', 'delete')),
  summary text,
  changes jsonb,
  created_at timestamptz not null default now()
);
comment on table public.activity_log is 'Nhật ký thay đổi dữ liệu, chỉ trưởng phòng đọc';

create index activity_log_entity_idx on public.activity_log (entity_type, entity_id, created_at desc);
create index activity_log_project_idx on public.activity_log (project_id, created_at desc);
create index activity_log_actor_idx on public.activity_log (actor_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Khóa ngoại còn thiếu từ migration 002-003 (bảng đích tạo ở file này).
-- ---------------------------------------------------------------------------
alter table public.expenses
  add constraint expenses_partner_fk
    foreign key (partner_id) references public.partners (id) on delete restrict,
  add constraint expenses_event_fk
    foreign key (event_id) references public.events (id) on delete set null;

alter table public.tasks
  add constraint tasks_moodboard_fk
    foreign key (moodboard_id) references public.moodboards (id) on delete set null;

alter table public.content_items
  add constraint content_items_moodboard_fk
    foreign key (moodboard_id) references public.moodboards (id) on delete set null;
