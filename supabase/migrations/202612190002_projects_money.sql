-- 202612190002_projects_money.sql
-- Dự án, ngân sách theo nhóm, chi phí, bộ công cụ bán hàng (spec mục 5).

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  developer text,                 -- chủ đầu tư
  location text,
  description text,
  phase public.project_phase not null default 'chuanbi',
  plan_state public.plan_state not null default 'soan',
  launch_date date,               -- ngày mở bán
  accent_color text check (accent_color is null or accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.projects is 'Dự án bất động sản; dự án lưu trữ vẫn xem được, không thêm việc mới';

create index projects_phase_idx on public.projects (phase) where not archived;
create index projects_created_by_idx on public.projects (created_by);

-- Mỗi dự án có đủ 5 dòng ngân sách (mỗi nhóm một dòng),
-- tạo bằng trigger projects_defaults (migration 006).
create table public.project_budgets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  grp public.budget_group not null,
  planned bigint not null default 0 check (planned >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, grp)
);
comment on table public.project_budgets is 'Ngân sách kế hoạch theo nhóm; duy nhất (project_id, grp)';

-- Chi phí thực tế. Nhóm qc không nhập ở đây: chi quảng cáo lấy từ
-- campaign_daily.spend (xem view v_project_budget).
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  grp public.budget_group not null check (grp <> 'qc'),
  amount bigint not null check (amount > 0),
  spent_on date not null default current_date,
  description text,
  -- Khóa ngoại tới partners/events được thêm ở migration 004
  -- (hai bảng đó tạo sau bảng này).
  partner_id uuid,
  event_id uuid,
  receipt_path text,              -- đường dẫn tệp chứng từ trong bucket attachments
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.expenses is 'Chi phí ngoài quảng cáo số; chi phí sự kiện có event_id';

create index expenses_project_grp_idx on public.expenses (project_id, grp);
create index expenses_partner_idx on public.expenses (partner_id);
create index expenses_event_idx on public.expenses (event_id);
create index expenses_created_by_idx on public.expenses (created_by);
create index expenses_spent_on_idx on public.expenses (spent_on);

-- Bộ công cụ bán hàng của từng dự án: tạo sẵn từ catalog.kit_template
-- khi tạo dự án (trigger projects_defaults), thêm/xóa dòng riêng được.
create table public.kit_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  label text not null,
  note text,
  link_url text check (link_url is null or link_url like 'https://%'),
  done boolean not null default false,
  done_by uuid references public.profiles (id) on delete set null,
  done_at timestamptz,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.kit_items is 'Mục bộ công cụ bán hàng của dự án, tích khi đã xong';

create index kit_items_project_idx on public.kit_items (project_id, sort);
create index kit_items_done_by_idx on public.kit_items (done_by);
