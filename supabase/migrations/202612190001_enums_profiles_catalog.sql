-- 202612190001_enums_profiles_catalog.sql
-- Đồ án "Phần mềm quản lý phòng marketing" — spec mục 5 (kiểu liệt kê,
-- người dùng, danh mục) và mục 6 (hàm hỗ trợ phân quyền).
-- Quy ước chung: khóa chính uuid, tiền bigint (đồng), ngày không giờ là date,
-- mọi bảng có created_at/updated_at trừ khi ghi khác.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 11 kiểu liệt kê (spec mục 5)
-- ---------------------------------------------------------------------------
create type public.app_role as enum (
  'truongphong', -- Trưởng phòng (super admin)
  'digital',     -- Digital marketing
  'noidung',     -- Content marketing
  'thietke',     -- Thiết kế
  'dungphim',    -- Dựng phim
  'tonghop',     -- Marketing tổng hợp
  'sukien'       -- Tổ chức sự kiện
);
create type public.project_phase as enum ('chuanbi', 'mban', 'bangiao', 'vanhanh');
create type public.plan_state as enum ('soan', 'cho_duyet', 'da_duyet');
-- qc quảng cáo số, th thương hiệu, sx sản xuất ảnh/phim, sk sự kiện,
-- bc truyền thông báo chí
create type public.budget_group as enum ('qc', 'th', 'sx', 'sk', 'bc');
create type public.task_status as enum ('moi', 'dang', 'duyet', 'xong');
create type public.content_status as enum ('y', 'lam', 'duyet', 'dang');
create type public.campaign_status as enum ('chay', 'tam', 'xong');
create type public.event_status as enum ('chuanbi', 'dien', 'xong', 'huy');
create type public.partner_status as enum ('dang', 'cho', 'xong');
create type public.proposal_status as enum (
  'soan', 'cho_truong_phong', 'da_trinh', 'da_duyet', 'khong_duyet'
);
create type public.board_item_type as enum ('image', 'color', 'note', 'link');

-- ---------------------------------------------------------------------------
-- Người dùng: một dòng cho mỗi tài khoản auth.users.
-- Dòng được tạo bằng trigger handle_new_user (migration 006);
-- chỉ trưởng phòng đổi được role/is_active (trigger profiles_guard, 006).
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  role public.app_role not null default 'tonghop',
  phone text,
  avatar_path text,
  is_active boolean not null default true,
  must_change_password boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Hồ sơ người dùng, khóa chính trùng auth.users.id';

create index profiles_role_idx on public.profiles (role) where is_active;

-- ---------------------------------------------------------------------------
-- Danh mục sửa được (loại việc, dạng bài, kênh, loại đối tác, loại tờ trình,
-- mục bộ công cụ bán hàng mẫu, mục soát quy định). Giá trị đầu ở seed.sql.
-- Bảng này dùng khóa chính (kind, code) thay cho id uuid theo spec mục 5.
-- Các cột *_code ở bảng khác lưu catalog.code của kind tương ứng
-- (tasks.type_code -> task_type, content_items.kind_code -> content_kind,
-- content_items.channel_code/campaigns.channel_code -> channel,
-- partners.kind_code -> partner_kind, proposals.kind_code -> proposal_kind).
-- ---------------------------------------------------------------------------
create table public.catalog (
  kind text not null check (kind in (
    'task_type', 'content_kind', 'channel', 'partner_kind',
    'proposal_kind', 'kit_template', 'policy_check'
  )),
  code text not null,
  label text not null,
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (kind, code)
);
comment on table public.catalog is 'Danh mục dùng chung, khóa chính (kind, code)';

create index catalog_kind_sort_idx on public.catalog (kind, sort) where active;

-- ---------------------------------------------------------------------------
-- Hàm hỗ trợ phân quyền (spec mục 6). security definer để đọc profiles
-- mà không bị RLS của chính bảng profiles chặn; tài khoản bị khóa
-- (is_active = false) coi như không có vai trò, không đọc/ghi được gì.
-- ---------------------------------------------------------------------------
create function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() = 'truongphong', false)
$$;

create function public.has_role(roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() = any (roles), false)
$$;

-- Người dùng đang hoạt động (đã đăng nhập và không bị khóa).
create function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_app_role() is not null
$$;

-- Tên hiển thị của vai trò, dùng trong câu thông báo/nhật ký.
create function public.role_label(p_role public.app_role)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_role
    when 'truongphong' then 'Trưởng phòng'
    when 'digital' then 'Digital marketing'
    when 'noidung' then 'Content marketing'
    when 'thietke' then 'Thiết kế'
    when 'dungphim' then 'Dựng phim'
    when 'tonghop' then 'Marketing tổng hợp'
    when 'sukien' then 'Tổ chức sự kiện'
  end
$$;

-- Hàm trigger dùng chung: tự cập nhật updated_at (gắn ở migration 006).
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
