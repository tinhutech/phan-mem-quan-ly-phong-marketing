-- 202612190003_tasks_content.sql
-- Gói việc mẫu, công việc, bình luận, tệp đính kèm, lịch nội dung
-- (spec mục 5). Luồng trạng thái việc/bài đăng ở mục 8.1-8.2,
-- trigger kiểm tra luồng nằm ở migration 006.

-- Gói việc mẫu; bốn gói đầu nằm trong seed.sql (mục 9.1).
create table public.task_packs (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  anchor_label text not null,     -- ví dụ "Ngày mở bán", "Thứ Hai của tuần"
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.task_packs is 'Gói việc mẫu, sinh việc theo ngày mốc bằng apply_task_pack()';

create table public.task_pack_items (
  id uuid primary key default gen_random_uuid(),
  pack_id uuid not null references public.task_packs (id) on delete cascade,
  title text not null,
  type_code text,                 -- catalog.code của kind = 'task_type'
  assignee_role public.app_role not null,
  offset_days int not null default 0,  -- âm là trước ngày mốc
  note text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.task_pack_items is 'Dòng việc trong gói mẫu; hạn = ngày mốc + offset_days';

create index task_pack_items_pack_idx on public.task_pack_items (pack_id, sort);

-- Công việc. project_id trống là việc chung cả phòng.
-- assignee_id trống nghĩa là giao cho cả vị trí assignee_role:
-- mọi người cùng vai trò đều thấy và nhận được việc.
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete cascade,
  title text not null,
  type_code text,                 -- catalog.code của kind = 'task_type'
  note text,                      -- yêu cầu công việc
  assignee_role public.app_role not null,
  assignee_id uuid references public.profiles (id) on delete set null,
  status public.task_status not null default 'moi',
  priority smallint not null default 2 check (priority in (1, 2, 3)), -- 1 gấp, 2 thường, 3 thong thả
  due_date date,
  moodboard_id uuid,              -- khóa ngoại thêm ở migration 004
  pack_id uuid references public.task_packs (id) on delete set null,
  sort numeric not null default 0,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  started_at timestamptz,
  submitted_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.tasks is 'Công việc; mốc thời gian tự điền theo chuyển trạng thái (tasks_guard)';

create index tasks_status_due_idx on public.tasks (status, due_date);
create index tasks_assignee_idx on public.tasks (assignee_id);
create index tasks_assignee_role_idx on public.tasks (assignee_role) where assignee_id is null;
create index tasks_project_idx on public.tasks (project_id);
create index tasks_created_by_idx on public.tasks (created_by);
create index tasks_moodboard_idx on public.tasks (moodboard_id);
create index tasks_pack_idx on public.tasks (pack_id);
create index tasks_approved_by_idx on public.tasks (approved_by);

-- Bình luận gắn đa hình theo (entity_type, entity_id).
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('task', 'content', 'proposal', 'event')),
  entity_id uuid not null,
  author_id uuid references public.profiles (id) on delete set null default auth.uid(),
  body text not null check (btrim(body) <> ''),
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.comments is 'Bình luận cho việc, bài đăng, tờ trình, sự kiện';

create index comments_entity_idx on public.comments (entity_type, entity_id, created_at);
create index comments_author_idx on public.comments (author_id);

-- Tệp đính kèm: tệp thật nằm trong Storage bucket attachments,
-- đường dẫn dạng entity_type/entity_id/tên-tệp. Tối đa 25 MB mỗi tệp.
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('task', 'content', 'proposal', 'event')),
  entity_id uuid not null,
  bucket text not null default 'attachments',
  path text not null,
  file_name text not null,
  mime text,
  size_bytes bigint check (size_bytes is null or (size_bytes >= 0 and size_bytes <= 26214400)),
  uploaded_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket, path)
);
comment on table public.attachments is 'Siêu dữ liệu tệp đính kèm; tệp thật ở Storage';

create index attachments_entity_idx on public.attachments (entity_type, entity_id);
create index attachments_uploaded_by_idx on public.attachments (uploaded_by);

-- Lịch nội dung. Bài ở trạng thái chờ duyệt (duyet) hoặc đã đăng (dang)
-- bắt buộc đã soát quy định (policy_checked = true).
create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  kind_code text,                 -- catalog.code của kind = 'content_kind'
  channel_code text,              -- catalog.code của kind = 'channel'
  publish_date date,
  owner_role public.app_role,
  owner_id uuid references public.profiles (id) on delete set null,
  status public.content_status not null default 'y',
  policy_checked boolean not null default false,
  policy_checked_by uuid references public.profiles (id) on delete set null,
  policy_checked_at timestamptz,
  brief text,                     -- yêu cầu công việc
  body text,                      -- nội dung bài
  external_url text check (external_url is null or external_url like 'https://%'),
  moodboard_id uuid,              -- khóa ngoại thêm ở migration 004
  task_id uuid references public.tasks (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status not in ('duyet', 'dang') or policy_checked)
);
comment on table public.content_items is 'Bài trong lịch nội dung; duyet/dang bắt buộc policy_checked';

create index content_publish_idx on public.content_items (publish_date);
create index content_project_status_idx on public.content_items (project_id, status);
create index content_owner_idx on public.content_items (owner_id);
create index content_created_by_idx on public.content_items (created_by);
create index content_moodboard_idx on public.content_items (moodboard_id);
create index content_task_idx on public.content_items (task_id);
create index content_approved_by_idx on public.content_items (approved_by);
create index content_policy_by_idx on public.content_items (policy_checked_by);
