-- 202612190006_triggers_functions_views.sql
-- Trigger, hàm nghiệp vụ, view báo cáo và Storage (spec mục 6, 8).
-- Lưu ý chung: khi auth.uid() trống (máy chủ dùng service role, seed,
-- chạy SQL trực tiếp) các trigger "guard" bỏ qua kiểm tra người làm,
-- vì RLS đã chặn người dùng qua API và service role là quyền quản trị.
-- Mốc thời gian vẫn được tự điền như thường.

-- ---------------------------------------------------------------------------
-- set_updated_at: gắn cho mọi bảng có cột updated_at
-- (activity_log chỉ thêm dòng nên không có updated_at).
-- ---------------------------------------------------------------------------
create trigger set_updated_at_profiles before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger set_updated_at_catalog before update on public.catalog
  for each row execute function public.set_updated_at();
create trigger set_updated_at_projects before update on public.projects
  for each row execute function public.set_updated_at();
create trigger set_updated_at_project_budgets before update on public.project_budgets
  for each row execute function public.set_updated_at();
create trigger set_updated_at_expenses before update on public.expenses
  for each row execute function public.set_updated_at();
create trigger set_updated_at_kit_items before update on public.kit_items
  for each row execute function public.set_updated_at();
create trigger set_updated_at_task_packs before update on public.task_packs
  for each row execute function public.set_updated_at();
create trigger set_updated_at_task_pack_items before update on public.task_pack_items
  for each row execute function public.set_updated_at();
create trigger set_updated_at_tasks before update on public.tasks
  for each row execute function public.set_updated_at();
create trigger set_updated_at_comments before update on public.comments
  for each row execute function public.set_updated_at();
create trigger set_updated_at_attachments before update on public.attachments
  for each row execute function public.set_updated_at();
create trigger set_updated_at_content_items before update on public.content_items
  for each row execute function public.set_updated_at();
create trigger set_updated_at_campaigns before update on public.campaigns
  for each row execute function public.set_updated_at();
create trigger set_updated_at_campaign_daily before update on public.campaign_daily
  for each row execute function public.set_updated_at();
create trigger set_updated_at_events before update on public.events
  for each row execute function public.set_updated_at();
create trigger set_updated_at_event_checklist before update on public.event_checklist
  for each row execute function public.set_updated_at();
create trigger set_updated_at_partners before update on public.partners
  for each row execute function public.set_updated_at();
create trigger set_updated_at_project_partners before update on public.project_partners
  for each row execute function public.set_updated_at();
create trigger set_updated_at_proposals before update on public.proposals
  for each row execute function public.set_updated_at();
create trigger set_updated_at_moodboards before update on public.moodboards
  for each row execute function public.set_updated_at();
create trigger set_updated_at_moodboard_items before update on public.moodboard_items
  for each row execute function public.set_updated_at();
create trigger set_updated_at_notifications before update on public.notifications
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Hàm thông báo (spec mục 6, 8.5). notify() không gửi cho chính người
-- vừa làm hành động; dedupe_key chống gửi trùng khi có khóa.
-- Chỉ trigger/hàm nội bộ gọi được (thu hồi quyền execute ở cuối file).
-- ---------------------------------------------------------------------------
create function public.notify(
  p_user uuid,
  p_kind text,
  p_title text,
  p_body text default null,
  p_link text default null,
  p_entity_type text default null,
  p_entity_id uuid default null,
  p_dedupe_key text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_user is null or p_user = auth.uid() then
    return null;
  end if;
  insert into public.notifications
    (user_id, kind, title, body, link, entity_type, entity_id, dedupe_key)
  values
    (p_user, p_kind, p_title, p_body, p_link, p_entity_type, p_entity_id, p_dedupe_key)
  on conflict do nothing
  returning id into v_id;
  return v_id;
end;
$$;

create function public.notify_role(
  p_role public.app_role,
  p_kind text,
  p_title text,
  p_body text default null,
  p_link text default null,
  p_entity_type text default null,
  p_entity_id uuid default null,
  p_dedupe_key text default null
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_count int := 0;
begin
  for v_user in
    select id from public.profiles where role = p_role and is_active
  loop
    if public.notify(v_user, p_kind, p_title, p_body, p_link,
                     p_entity_type, p_entity_id, p_dedupe_key) is not null then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- Gửi cho cả phòng (mọi người đang hoạt động, trừ người làm hành động).
create function public.notify_all(
  p_kind text,
  p_title text,
  p_body text default null,
  p_link text default null,
  p_entity_type text default null,
  p_entity_id uuid default null,
  p_dedupe_key text default null
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_count int := 0;
begin
  for v_user in
    select id from public.profiles where is_active
  loop
    if public.notify(v_user, p_kind, p_title, p_body, p_link,
                     p_entity_type, p_entity_id, p_dedupe_key) is not null then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- Cảnh báo nhóm ngân sách đạt 90% / vượt 100% kế hoạch (mục 8.5).
-- Khóa chống trùng gồm ngưỡng + nhóm + dự án nên mỗi ngưỡng chỉ báo một lần.
create function public.check_budget_threshold(
  p_project uuid,
  p_grp public.budget_group
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_planned bigint;
  v_spent bigint;
  v_pct numeric;
  v_project_name text;
  v_grp_label text;
  v_threshold int;
begin
  select planned into v_planned
  from public.project_budgets
  where project_id = p_project and grp = p_grp;
  if v_planned is null or v_planned <= 0 then
    return;
  end if;

  if p_grp = 'qc' then
    select coalesce(sum(cd.spend), 0) into v_spent
    from public.campaign_daily cd
    join public.campaigns c on c.id = cd.campaign_id
    where c.project_id = p_project;
  else
    select coalesce(sum(amount), 0) into v_spent
    from public.expenses
    where project_id = p_project and grp = p_grp;
  end if;

  v_pct := v_spent::numeric * 100 / v_planned;
  if v_pct < 90 then
    return;
  end if;
  v_threshold := case when v_pct >= 100 then 100 else 90 end;

  select name into v_project_name from public.projects where id = p_project;
  v_grp_label := case p_grp
    when 'qc' then 'Quảng cáo số'
    when 'th' then 'Thương hiệu'
    when 'sx' then 'Sản xuất ảnh và phim'
    when 'sk' then 'Sự kiện'
    when 'bc' then 'Truyền thông báo chí'
  end;

  perform public.notify_role(
    'truongphong', 'budget_threshold',
    v_grp_label || ' của ' || coalesce(v_project_name, 'dự án')
      || ' đã chi ' || round(v_pct)::text || ' phần trăm ngân sách',
    null, '/du-an', 'project', p_project,
    'budget:' || v_threshold::text || ':' || p_grp::text || ':' || p_project::text
  );
  perform public.notify_role(
    'tonghop', 'budget_threshold',
    v_grp_label || ' của ' || coalesce(v_project_name, 'dự án')
      || ' đã chi ' || round(v_pct)::text || ' phần trăm ngân sách',
    null, '/du-an', 'project', p_project,
    'budget:' || v_threshold::text || ':' || p_grp::text || ':' || p_project::text
  );
end;
$$;

create function public.budget_threshold_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project uuid;
begin
  if tg_table_name = 'expenses' then
    if tg_op in ('UPDATE', 'DELETE') then
      perform public.check_budget_threshold(old.project_id, old.grp);
    end if;
    if tg_op in ('INSERT', 'UPDATE') then
      perform public.check_budget_threshold(new.project_id, new.grp);
    end if;
  elsif tg_table_name = 'campaign_daily' then
    if tg_op in ('UPDATE', 'DELETE') then
      select project_id into v_project from public.campaigns where id = old.campaign_id;
      if v_project is not null then
        perform public.check_budget_threshold(v_project, 'qc');
      end if;
    end if;
    if tg_op in ('INSERT', 'UPDATE') then
      select project_id into v_project from public.campaigns where id = new.campaign_id;
      if v_project is not null then
        perform public.check_budget_threshold(v_project, 'qc');
      end if;
    end if;
  elsif tg_table_name = 'project_budgets' then
    perform public.check_budget_threshold(new.project_id, new.grp);
  end if;
  return coalesce(new, old);
end;
$$;

create trigger budget_threshold_expenses
  after insert or update or delete on public.expenses
  for each row execute function public.budget_threshold_trigger();
create trigger budget_threshold_campaign_daily
  after insert or update or delete on public.campaign_daily
  for each row execute function public.budget_threshold_trigger();
create trigger budget_threshold_project_budgets
  after update of planned on public.project_budgets
  for each row execute function public.budget_threshold_trigger();

-- ---------------------------------------------------------------------------
-- handle_new_user: có tài khoản mới trong auth.users thì tạo dòng profiles,
-- họ tên và vai trò lấy từ raw_user_meta_data (máy chủ gửi khi mời người dùng).
-- Vai trò không hợp lệ hoặc thiếu thì mặc định tonghop, trưởng phòng sửa sau.
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      new.email,
      'Người dùng mới'
    ),
    case
      when new.raw_user_meta_data ->> 'role' in
        ('truongphong', 'digital', 'noidung', 'thietke', 'dungphim', 'tonghop', 'sukien')
      then (new.raw_user_meta_data ->> 'role')::public.app_role
      else 'tonghop'::public.app_role
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- profiles_guard: người không phải trưởng phòng không đổi được role,
-- is_active; luôn còn ít nhất một trưởng phòng đang hoạt động
-- (chặn hạ vai trò, khóa hoặc xóa người cuối cùng).
-- ---------------------------------------------------------------------------
create function public.profiles_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_other_admins int;
begin
  if tg_op = 'UPDATE'
     and auth.uid() is not null
     and not public.is_super_admin()
     and (new.role is distinct from old.role
          or new.is_active is distinct from old.is_active) then
    raise exception 'Chỉ trưởng phòng mới đổi được vai trò hoặc khóa tài khoản';
  end if;

  if old.role = 'truongphong' and old.is_active
     and (tg_op = 'DELETE'
          or new.role <> 'truongphong'
          or not new.is_active) then
    select count(*) into v_other_admins
    from public.profiles
    where role = 'truongphong' and is_active and id <> old.id;
    if v_other_admins = 0 then
      raise exception 'Phải còn ít nhất một trưởng phòng đang hoạt động';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger profiles_guard
  before update or delete on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------------
-- projects_defaults: dự án mới có sẵn 5 dòng ngân sách (kế hoạch 0)
-- và bộ công cụ bán hàng sao chép từ catalog.kit_template.
-- ---------------------------------------------------------------------------
create function public.projects_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.project_budgets (project_id, grp, planned)
  select new.id, g.grp, 0
  from unnest(enum_range(null::public.budget_group)) as g (grp)
  on conflict (project_id, grp) do nothing;

  insert into public.kit_items (project_id, label, sort)
  select new.id, c.label, c.sort
  from public.catalog c
  where c.kind = 'kit_template' and c.active
  order by c.sort;

  return new;
end;
$$;

create trigger projects_defaults
  after insert on public.projects
  for each row execute function public.projects_defaults();

-- ---------------------------------------------------------------------------
-- tasks_guard (mục 8.1): người không phải trưởng phòng chỉ được chuyển
-- moi -> dang, dang -> duyet, duyet -> dang; không đặt xong,
-- không tự đặt approved_by. Trưởng phòng đổi tự do.
-- Tự điền started_at/submitted_at/approved_at/completed_at;
-- mở lại (xong -> dang) xóa completed_at.
-- Dự án đã lưu trữ không thêm việc mới.
-- ---------------------------------------------------------------------------
create function public.tasks_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin boolean := public.is_super_admin();
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and new.project_id is not null and exists (
      select 1 from public.projects p where p.id = new.project_id and p.archived
    ) then
      raise exception 'Dự án đã lưu trữ, không thêm việc mới được';
    end if;
    if auth.uid() is not null and not v_is_admin then
      if new.status <> 'moi' then
        raise exception 'Việc mới phải ở trạng thái Mới giao';
      end if;
      if new.approved_by is not null then
        raise exception 'Chỉ trưởng phòng mới duyệt việc';
      end if;
    end if;
    if new.status = 'dang' then
      new.started_at := coalesce(new.started_at, now());
    elsif new.status = 'duyet' then
      new.submitted_at := coalesce(new.submitted_at, now());
    elsif new.status = 'xong' then
      new.approved_by := coalesce(new.approved_by, auth.uid());
      new.approved_at := coalesce(new.approved_at, now());
      new.completed_at := coalesce(new.completed_at, now());
    end if;
    return new;
  end if;

  -- UPDATE
  if auth.uid() is not null and not v_is_admin then
    if new.approved_by is distinct from old.approved_by then
      raise exception 'Chỉ trưởng phòng mới duyệt việc';
    end if;
    if new.status is distinct from old.status
       and not (
         (old.status = 'moi' and new.status = 'dang')
         or (old.status = 'dang' and new.status = 'duyet')
         or (old.status = 'duyet' and new.status = 'dang')
       ) then
      raise exception 'Bước chuyển trạng thái việc này chỉ trưởng phòng mới làm được';
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'dang' and old.status = 'moi' then
      new.started_at := coalesce(new.started_at, now());
    elsif new.status = 'duyet' then
      new.submitted_at := now();
    elsif new.status = 'xong' then
      new.approved_by := coalesce(new.approved_by, auth.uid());
      new.approved_at := now();
      new.completed_at := now();
    elsif old.status = 'xong' then
      -- Mở lại việc đã xong
      new.completed_at := null;
    end if;
  end if;

  return new;
end;
$$;

create trigger tasks_guard
  before insert or update on public.tasks
  for each row execute function public.tasks_guard();

-- ---------------------------------------------------------------------------
-- content_guard (mục 8.2): duyet/dang chỉ khi policy_checked = true.
-- Người không phải trưởng phòng chỉ được y -> lam, lam -> duyet,
-- duyet -> lam. Bỏ tích soát quy định khi bài đang duyet/dang thì
-- tự đưa về lam. Đặt published_at khi sang dang, xóa khi gỡ về lam.
-- Tự ghi policy_checked_by/policy_checked_at khi tích/bỏ tích.
-- ---------------------------------------------------------------------------
create function public.content_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin boolean := public.is_super_admin();
begin
  -- Ghi người soát và thời điểm soát
  if tg_op = 'INSERT' then
    if new.policy_checked then
      new.policy_checked_by := coalesce(new.policy_checked_by, auth.uid());
      new.policy_checked_at := coalesce(new.policy_checked_at, now());
    else
      new.policy_checked_by := null;
      new.policy_checked_at := null;
    end if;
    if auth.uid() is not null and not v_is_admin and new.status in ('duyet', 'dang') then
      raise exception 'Bài mới phải qua trạng thái Đang làm trước khi gửi duyệt';
    end if;
  else
    if new.policy_checked and not old.policy_checked then
      new.policy_checked_by := auth.uid();
      new.policy_checked_at := now();
    elsif not new.policy_checked and old.policy_checked then
      new.policy_checked_by := null;
      new.policy_checked_at := null;
      -- Bỏ soát khi bài đang chờ duyệt/đã đăng: đưa về Đang làm
      if old.status in ('duyet', 'dang') and new.status = old.status then
        new.status := 'lam';
        new.published_at := null;
      end if;
    end if;

    if auth.uid() is not null and not v_is_admin
       and new.status is distinct from old.status
       and not (
         (old.status = 'y' and new.status = 'lam')
         or (old.status = 'lam' and new.status = 'duyet')
         or (old.status = 'duyet' and new.status = 'lam')
         -- Trường hợp tự đưa về lam do bỏ soát quy định ở trên
         or (old.status = 'dang' and new.status = 'lam' and not new.policy_checked)
       ) then
      raise exception 'Duyệt và đăng bài chỉ trưởng phòng mới làm được';
    end if;
  end if;

  if new.status in ('duyet', 'dang') and not new.policy_checked then
    raise exception 'Bài phải được soát quy định trước khi gửi duyệt hoặc đăng';
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'dang' then
      new.published_at := coalesce(new.published_at, now());
      new.approved_by := coalesce(new.approved_by, auth.uid());
    elsif old.status = 'dang' and new.status = 'lam' then
      new.published_at := null;
    end if;
  elsif tg_op = 'INSERT' and new.status = 'dang' then
    new.published_at := coalesce(new.published_at, now());
    new.approved_by := coalesce(new.approved_by, auth.uid());
  end if;

  return new;
end;
$$;

create trigger content_guard
  before insert or update on public.content_items
  for each row execute function public.content_guard();

-- ---------------------------------------------------------------------------
-- campaign_daily_guard: ngày nhập phải nằm trong khoảng chạy chiến dịch
-- (từ start_date đến hôm nay + 1 ngày theo giờ Việt Nam, không quá end_date);
-- visits không lớn hơn tổng leads lũy kế, deals không lớn hơn tổng
-- visits lũy kế của cả chiến dịch. Lỗi nêu rõ con số đang so.
-- ---------------------------------------------------------------------------
create function public.campaign_daily_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_leads bigint;
  v_visits bigint;
  v_deals bigint;
begin
  select * into v_campaign from public.campaigns where id = new.campaign_id;
  if not found then
    return new; -- khóa ngoại sẽ báo lỗi chiến dịch không tồn tại
  end if;

  if new.day < v_campaign.start_date then
    raise exception 'Ngày % trước ngày bắt đầu chiến dịch (%)',
      to_char(new.day, 'DD/MM/YYYY'), to_char(v_campaign.start_date, 'DD/MM/YYYY');
  end if;
  if v_campaign.end_date is not null and new.day > v_campaign.end_date then
    raise exception 'Ngày % sau ngày kết thúc chiến dịch (%)',
      to_char(new.day, 'DD/MM/YYYY'), to_char(v_campaign.end_date, 'DD/MM/YYYY');
  end if;
  if new.day > v_today + 1 then
    raise exception 'Không nhập số liệu cho ngày tương lai quá một ngày (%)',
      to_char(new.day, 'DD/MM/YYYY');
  end if;

  -- Tổng lũy kế của cả chiến dịch, tính cả dòng đang ghi.
  -- Loại dòng cùng ngày ra trước để nhập kiểu upsert (ghi đè theo ngày)
  -- không bị cộng trùng số liệu cũ của chính ngày đó.
  select coalesce(sum(leads), 0) + new.leads,
         coalesce(sum(visits), 0) + new.visits,
         coalesce(sum(deals), 0) + new.deals
    into v_leads, v_visits, v_deals
  from public.campaign_daily
  where campaign_id = new.campaign_id
    and day <> new.day
    and (tg_op = 'INSERT' or id <> old.id);

  if v_visits > v_leads then
    raise exception 'Số khách đến xem lũy kế (%) đang lớn hơn số khách để lại thông tin lũy kế (%); kiểm tra lại số liệu đã nhập',
      v_visits, v_leads;
  end if;
  if v_deals > v_visits then
    raise exception 'Số giao dịch lũy kế (%) đang lớn hơn số khách đến xem lũy kế (%); kiểm tra lại số liệu đã nhập',
      v_deals, v_visits;
  end if;

  return new;
end;
$$;

create trigger campaign_daily_guard
  before insert or update on public.campaign_daily
  for each row execute function public.campaign_daily_guard();

-- ---------------------------------------------------------------------------
-- proposals_guard (mục 8.3): chỉ cho các bước chuyển trong bảng,
-- kiểm người làm bước đó, tự điền submitted_at/sent_up_at/decided_at,
-- không duyệt bắt buộc decision_note, sinh ref_no TT-yyyy-nnn khi thêm mới.
-- ---------------------------------------------------------------------------
create function public.proposals_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin boolean := public.is_super_admin();
  v_year int;
  v_next int;
begin
  if tg_op = 'INSERT' then
    if new.ref_no is null then
      v_year := extract(year from (now() at time zone 'Asia/Ho_Chi_Minh'))::int;
      -- Khóa theo năm để hai tờ trình tạo cùng lúc không trùng số hiệu
      perform pg_advisory_xact_lock(hashtext('proposals_ref_' || v_year::text));
      select coalesce(max(substring(ref_no from 9)::int), 0) + 1 into v_next
      from public.proposals
      where ref_no like 'TT-' || v_year::text || '-%'
        and substring(ref_no from 9) ~ '^[0-9]+$';
      new.ref_no := 'TT-' || v_year::text || '-' || lpad(v_next::text, 3, '0');
    end if;
    if auth.uid() is not null and not v_is_admin and new.status <> 'soan' then
      raise exception 'Tờ trình mới phải ở trạng thái Đang soạn';
    end if;
    if new.status = 'cho_truong_phong' then
      new.submitted_at := coalesce(new.submitted_at, now());
    elsif new.status = 'da_trinh' then
      new.sent_up_at := coalesce(new.sent_up_at, now());
    elsif new.status in ('da_duyet', 'khong_duyet') then
      new.decided_at := coalesce(new.decided_at, now());
    end if;
    if new.status = 'khong_duyet' and btrim(coalesce(new.decision_note, '')) = '' then
      raise exception 'Không duyệt tờ trình phải ghi rõ lý do';
    end if;
    return new;
  end if;

  -- UPDATE: số hiệu và người soạn không đổi
  if new.ref_no is distinct from old.ref_no and auth.uid() is not null then
    raise exception 'Không đổi được số hiệu tờ trình';
  end if;
  if new.author_id is distinct from old.author_id and auth.uid() is not null then
    raise exception 'Không đổi được người soạn tờ trình';
  end if;

  if new.status is distinct from old.status and auth.uid() is not null then
    if old.status = 'soan' and new.status = 'cho_truong_phong' then
      if not v_is_admin and old.author_id <> auth.uid() then
        raise exception 'Chỉ người soạn hoặc trưởng phòng mới gửi tờ trình';
      end if;
      if new.amount is null or btrim(coalesce(new.summary, '')) = '' then
        raise exception 'Gửi tờ trình phải có số tiền và tóm tắt';
      end if;
      new.submitted_at := now();
    elsif old.status = 'cho_truong_phong' and new.status = 'da_trinh' then
      if not v_is_admin then
        raise exception 'Chỉ trưởng phòng mới ghi nhận đã trình lên cấp trên';
      end if;
      new.sent_up_at := now();
    elsif old.status in ('cho_truong_phong', 'da_trinh')
          and new.status in ('da_duyet', 'khong_duyet') then
      if not v_is_admin then
        raise exception 'Chỉ trưởng phòng mới ghi kết quả tờ trình';
      end if;
      if new.status = 'khong_duyet'
         and btrim(coalesce(new.decision_note, '')) = '' then
        raise exception 'Không duyệt tờ trình phải ghi rõ lý do';
      end if;
      new.decided_at := now();
    elsif old.status = 'cho_truong_phong' and new.status = 'soan' then
      if not v_is_admin then
        raise exception 'Chỉ trưởng phòng mới trả lại tờ trình';
      end if;
    elsif old.status = 'khong_duyet' and new.status = 'soan' then
      if not v_is_admin and old.author_id <> auth.uid() then
        raise exception 'Chỉ người soạn hoặc trưởng phòng mới soạn lại tờ trình';
      end if;
      new.decided_at := null;
    else
      raise exception 'Không chuyển được tờ trình từ trạng thái % sang %',
        old.status, new.status;
    end if;
  end if;

  return new;
end;
$$;

create trigger proposals_guard
  before insert or update on public.proposals
  for each row execute function public.proposals_guard();

-- ---------------------------------------------------------------------------
-- proposals_sync: tờ trình loại kế hoạch (kind_code = 'kehoach') đổi
-- trạng thái thì cập nhật projects.plan_state tương ứng.
-- Đang soạn (soan) thì để nguyên kế hoạch dự án.
-- ---------------------------------------------------------------------------
create function public.proposals_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.plan_state;
begin
  if new.kind_code is distinct from 'kehoach' then
    return new;
  end if;
  v_plan := case new.status
    when 'cho_truong_phong' then 'cho_duyet'::public.plan_state
    when 'da_trinh' then 'cho_duyet'::public.plan_state
    when 'da_duyet' then 'da_duyet'::public.plan_state
    when 'khong_duyet' then 'soan'::public.plan_state
    else null
  end;
  if v_plan is not null then
    update public.projects
    set plan_state = v_plan
    where id = new.project_id and plan_state is distinct from v_plan;
  end if;
  return new;
end;
$$;

create trigger proposals_sync
  after insert or update of status, kind_code, project_id on public.proposals
  for each row execute function public.proposals_sync();

-- ---------------------------------------------------------------------------
-- log_activity: ghi nhật ký cho các bảng chính (spec mục 6).
-- changes là jsonb các cột đã đổi (cũ/mới); summary là câu tiếng Việt.
-- ---------------------------------------------------------------------------
create function public.log_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_actor uuid;
  v_project uuid;
  v_changes jsonb;
  v_label text;
  v_title text;
  v_verb text;
begin
  select id into v_actor from public.profiles where id = auth.uid();

  if tg_table_name = 'projects' then
    v_project := (v_row ->> 'id')::uuid;
  elsif tg_table_name = 'campaign_daily' then
    select project_id into v_project
    from public.campaigns where id = (v_row ->> 'campaign_id')::uuid;
  else
    v_project := nullif(v_row ->> 'project_id', '')::uuid;
  end if;
  -- Dự án đã bị xóa thì không gắn project_id nữa (tránh lỗi khóa ngoại)
  if v_project is not null and not exists (
    select 1 from public.projects where id = v_project
  ) then
    v_project := null;
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(
             jsonb_object_agg(k, jsonb_build_object('cu', v_old -> k, 'moi', v_new -> k)),
             '{}'::jsonb)
      into v_changes
    from jsonb_object_keys(v_new) as k
    where k <> 'updated_at' and (v_old -> k) is distinct from (v_new -> k);
    if v_changes = '{}'::jsonb then
      return coalesce(new, old); -- không có cột nào thật sự đổi
    end if;
  elsif tg_op = 'INSERT' then
    v_changes := v_new;
  else
    v_changes := v_old;
  end if;

  v_label := case tg_table_name
    when 'projects' then 'Dự án'
    when 'tasks' then 'Việc'
    when 'content_items' then 'Bài đăng'
    when 'campaigns' then 'Chiến dịch'
    when 'campaign_daily' then 'Số liệu ngày'
    when 'events' then 'Sự kiện'
    when 'expenses' then 'Chi phí'
    when 'proposals' then 'Tờ trình'
    when 'profiles' then 'Người dùng'
    when 'project_budgets' then 'Ngân sách'
    else tg_table_name
  end;
  v_title := coalesce(v_row ->> 'title', v_row ->> 'name',
                      v_row ->> 'full_name', v_row ->> 'ref_no',
                      v_row ->> 'label', '');
  v_verb := case tg_op
    when 'INSERT' then 'được tạo'
    when 'UPDATE' then 'được cập nhật'
    else 'bị xóa'
  end;

  insert into public.activity_log
    (actor_id, entity_type, entity_id, project_id, action, summary, changes)
  values (
    v_actor,
    tg_table_name,
    nullif(v_row ->> 'id', '')::uuid,
    v_project,
    lower(tg_op),
    v_label || case when v_title <> '' then ' "' || v_title || '"' else '' end
      || ' ' || v_verb,
    v_changes
  );
  return coalesce(new, old);
end;
$$;

create trigger log_activity_projects
  after insert or update or delete on public.projects
  for each row execute function public.log_activity();
create trigger log_activity_tasks
  after insert or update or delete on public.tasks
  for each row execute function public.log_activity();
create trigger log_activity_content_items
  after insert or update or delete on public.content_items
  for each row execute function public.log_activity();
create trigger log_activity_campaigns
  after insert or update or delete on public.campaigns
  for each row execute function public.log_activity();
create trigger log_activity_campaign_daily
  after insert or update or delete on public.campaign_daily
  for each row execute function public.log_activity();
create trigger log_activity_events
  after insert or update or delete on public.events
  for each row execute function public.log_activity();
create trigger log_activity_expenses
  after insert or update or delete on public.expenses
  for each row execute function public.log_activity();
create trigger log_activity_proposals
  after insert or update or delete on public.proposals
  for each row execute function public.log_activity();
create trigger log_activity_profiles
  after insert or update or delete on public.profiles
  for each row execute function public.log_activity();
create trigger log_activity_project_budgets
  after insert or update or delete on public.project_budgets
  for each row execute function public.log_activity();

-- ---------------------------------------------------------------------------
-- Trigger thông báo theo bảng ở mục 8.5.
-- ---------------------------------------------------------------------------
create function public.tasks_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_name text;
begin
  select full_name into v_actor_name from public.profiles where id = auth.uid();

  if tg_op = 'INSERT' then
    if new.assignee_id is not null then
      perform public.notify(new.assignee_id, 'task_assigned',
        'Bạn có việc mới: ' || new.title, null, '/viec', 'task', new.id);
    else
      perform public.notify_role(new.assignee_role, 'task_assigned_role',
        'Có việc mới cho ' || public.role_label(new.assignee_role) || ': ' || new.title,
        null, '/viec', 'task', new.id);
    end if;
    return new;
  end if;

  -- Nhận việc / giao lại cho người khác
  if new.assignee_id is distinct from old.assignee_id and new.assignee_id is not null then
    if old.assignee_id is null and new.assignee_id = auth.uid() then
      perform public.notify(new.created_by, 'task_claimed',
        coalesce(v_actor_name, 'Một thành viên') || ' đã nhận việc: ' || new.title,
        null, '/viec', 'task', new.id);
    else
      perform public.notify(new.assignee_id, 'task_assigned',
        'Bạn có việc mới: ' || new.title, null, '/viec', 'task', new.id);
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'duyet' then
      perform public.notify_role('truongphong', 'task_submitted',
        'Việc chờ duyệt: ' || new.title, null, '/viec', 'task', new.id);
    elsif old.status = 'duyet' and new.status = 'xong' then
      perform public.notify(new.assignee_id, 'task_approved',
        'Việc đã được duyệt: ' || new.title, null, '/viec', 'task', new.id);
      if new.created_by is distinct from new.assignee_id then
        perform public.notify(new.created_by, 'task_approved',
          'Việc đã được duyệt: ' || new.title, null, '/viec', 'task', new.id);
      end if;
    elsif old.status = 'duyet' and new.status = 'dang' and public.is_super_admin() then
      -- Trưởng phòng trả lại (người làm tự rút lại thì không báo)
      if new.assignee_id is not null then
        perform public.notify(new.assignee_id, 'task_returned',
          'Việc được trả lại: ' || new.title, null, '/viec', 'task', new.id);
      else
        perform public.notify_role(new.assignee_role, 'task_returned',
          'Việc được trả lại: ' || new.title, null, '/viec', 'task', new.id);
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger tasks_notify
  after insert or update on public.tasks
  for each row execute function public.tasks_notify();

create function public.content_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.policy_checked and not new.policy_checked
     and old.status in ('duyet', 'dang') then
    perform public.notify(new.owner_id, 'content_policy_unchecked',
      'Bài bị đưa về đang làm vì bỏ soát quy định: ' || new.title,
      null, '/noi-dung', 'content', new.id);
    if new.created_by is distinct from new.owner_id then
      perform public.notify(new.created_by, 'content_policy_unchecked',
        'Bài bị đưa về đang làm vì bỏ soát quy định: ' || new.title,
        null, '/noi-dung', 'content', new.id);
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'duyet' then
      perform public.notify_role('truongphong', 'content_submitted',
        'Bài chờ duyệt: ' || new.title, null, '/noi-dung', 'content', new.id);
    elsif old.status = 'duyet' and new.status = 'dang' then
      perform public.notify(new.owner_id, 'content_published',
        'Bài đã đăng: ' || new.title, null, '/noi-dung', 'content', new.id);
      if new.created_by is distinct from new.owner_id then
        perform public.notify(new.created_by, 'content_published',
          'Bài đã đăng: ' || new.title, null, '/noi-dung', 'content', new.id);
      end if;
    elsif old.status = 'duyet' and new.status = 'lam'
          and public.is_super_admin() and new.policy_checked then
      perform public.notify(new.owner_id, 'content_returned',
        'Bài được trả lại: ' || new.title, null, '/noi-dung', 'content', new.id);
      if new.created_by is distinct from new.owner_id then
        perform public.notify(new.created_by, 'content_returned',
          'Bài được trả lại: ' || new.title, null, '/noi-dung', 'content', new.id);
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger content_notify
  after update on public.content_items
  for each row execute function public.content_notify();

create function public.proposals_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'cho_truong_phong' then
      perform public.notify_role('truongphong', 'proposal_submitted',
        'Tờ trình chờ: ' || coalesce(new.ref_no, new.title),
        null, '/to-trinh/' || new.id::text, 'proposal', new.id);
    elsif new.status in ('da_duyet', 'khong_duyet') then
      perform public.notify(new.author_id, 'proposal_decided',
        'Tờ trình ' || coalesce(new.ref_no, '') || ' '
          || case when new.status = 'da_duyet' then 'được duyệt' else 'không duyệt' end,
        new.decision_note, '/to-trinh/' || new.id::text, 'proposal', new.id);
    elsif old.status = 'cho_truong_phong' and new.status = 'soan' then
      perform public.notify(new.author_id, 'proposal_returned',
        'Tờ trình được trả lại: ' || coalesce(new.ref_no, new.title),
        null, '/to-trinh/' || new.id::text, 'proposal', new.id);
    end if;
  end if;
  return new;
end;
$$;

create trigger proposals_notify
  after update on public.proposals
  for each row execute function public.proposals_notify();

create function public.projects_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phase_label text;
begin
  if new.phase is distinct from old.phase then
    v_phase_label := case new.phase
      when 'chuanbi' then 'Chuẩn bị'
      when 'mban' then 'Mở bán'
      when 'bangiao' then 'Bàn giao'
      when 'vanhanh' then 'Vận hành'
    end;
    perform public.notify_all('project_phase',
      new.name || ' chuyển sang giai đoạn ' || v_phase_label,
      null, '/du-an/' || new.slug, 'project', new.id);
  end if;
  return new;
end;
$$;

create trigger projects_notify
  after update of phase on public.projects
  for each row execute function public.projects_notify();

create function public.events_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'huy' and old.status <> 'huy' then
    perform public.notify_all('event_cancelled',
      'Sự kiện bị hủy: ' || new.name,
      null, '/su-kien/' || new.id::text, 'event', new.id);
  end if;
  return new;
end;
$$;

create trigger events_notify
  after update of status on public.events
  for each row execute function public.events_notify();

create function public.event_checklist_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.assignee_role is not null
     and (tg_op = 'INSERT' or new.assignee_role is distinct from old.assignee_role) then
    perform public.notify_role(new.assignee_role, 'checklist_assigned',
      'Mục chuẩn bị mới: ' || new.label,
      null, '/su-kien/' || new.event_id::text, 'event', new.event_id);
  end if;
  return new;
end;
$$;

create trigger event_checklist_notify
  after insert or update of assignee_role on public.event_checklist
  for each row execute function public.event_checklist_notify();

-- Bình luận mới: báo người làm, người tạo và người đã bình luận trước đó.
create function public.comments_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_name text;
  v_title text;
  v_link text;
  v_recipients uuid[] := '{}';
  v_user uuid;
begin
  select full_name into v_actor_name from public.profiles where id = new.author_id;

  if new.entity_type = 'task' then
    select title, array_remove(array[assignee_id, created_by], null)
      into v_title, v_recipients
    from public.tasks where id = new.entity_id;
    v_link := '/viec';
  elsif new.entity_type = 'content' then
    select title, array_remove(array[owner_id, created_by], null)
      into v_title, v_recipients
    from public.content_items where id = new.entity_id;
    v_link := '/noi-dung';
  elsif new.entity_type = 'proposal' then
    select coalesce(ref_no, title), array[author_id]
      into v_title, v_recipients
    from public.proposals where id = new.entity_id;
    v_link := '/to-trinh/' || new.entity_id::text;
  elsif new.entity_type = 'event' then
    select name, array_remove(array[owner_id], null)
      into v_title, v_recipients
    from public.events where id = new.entity_id;
    v_link := '/su-kien/' || new.entity_id::text;
  end if;

  select v_recipients || coalesce(array_agg(distinct author_id), '{}')
    into v_recipients
  from public.comments
  where entity_type = new.entity_type
    and entity_id = new.entity_id
    and id <> new.id
    and author_id is not null;

  foreach v_user in array coalesce(v_recipients, '{}'::uuid[])
  loop
    perform public.notify(v_user, 'comment_new',
      coalesce(v_actor_name, 'Một thành viên') || ' bình luận ở '
        || coalesce(v_title, 'một mục'),
      left(new.body, 200), v_link, new.entity_type, new.entity_id);
  end loop;
  return new;
end;
$$;

create trigger comments_notify
  after insert on public.comments
  for each row execute function public.comments_notify();

-- ---------------------------------------------------------------------------
-- apply_task_pack: sinh việc từ gói mẫu theo ngày mốc (spec mục 6).
-- Chỉ trưởng phòng và marketing tổng hợp. Trả số việc đã tạo.
-- ---------------------------------------------------------------------------
create function public.apply_task_pack(
  p_pack uuid,
  p_project uuid,
  p_anchor date
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  if auth.uid() is not null
     and not public.has_role(array['truongphong', 'tonghop']::public.app_role[]) then
    raise exception 'Chỉ trưởng phòng và marketing tổng hợp mới tạo việc từ gói mẫu';
  end if;
  if not exists (select 1 from public.task_packs where id = p_pack and active) then
    raise exception 'Gói việc mẫu không tồn tại hoặc đã ngừng dùng';
  end if;
  if p_project is not null and exists (
    select 1 from public.projects where id = p_project and archived
  ) then
    raise exception 'Dự án đã lưu trữ, không thêm việc mới được';
  end if;

  insert into public.tasks
    (project_id, title, type_code, note, assignee_role, status,
     due_date, pack_id, sort, created_by)
  select p_project, i.title, i.type_code, i.note, i.assignee_role, 'moi',
         p_anchor + i.offset_days, p_pack, i.sort, auth.uid()
  from public.task_pack_items i
  where i.pack_id = p_pack
  order by i.sort;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- daily_digest: chạy mỗi sáng qua /api/cron/daily (service role).
-- Việc đến hạn ngày mai, việc quá hạn, bài đăng ngày mai chưa duyệt,
-- chiến dịch đang chạy chưa nhập số liệu hôm qua.
-- dedupe_key gồm ngày nên chạy lại trong ngày không gửi trùng.
-- ---------------------------------------------------------------------------
create function public.daily_digest()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_count int := 0;
  r record;
begin
  -- Việc đến hạn ngày mai
  for r in
    select id, title, assignee_id, assignee_role
    from public.tasks
    where status <> 'xong' and due_date = v_today + 1
  loop
    if r.assignee_id is not null then
      if public.notify(r.assignee_id, 'task_due_tomorrow',
           'Việc đến hạn ngày mai: ' || r.title, null, '/viec',
           'task', r.id, 'due:' || v_today::text) is not null then
        v_count := v_count + 1;
      end if;
    else
      v_count := v_count + public.notify_role(r.assignee_role, 'task_due_tomorrow',
        'Việc đến hạn ngày mai: ' || r.title, null, '/viec',
        'task', r.id, 'due:' || v_today::text);
    end if;
  end loop;

  -- Việc quá hạn: người làm (hoặc cả vị trí) và trưởng phòng
  for r in
    select id, title, assignee_id, assignee_role
    from public.tasks
    where status <> 'xong' and due_date < v_today
  loop
    if r.assignee_id is not null then
      if public.notify(r.assignee_id, 'task_overdue',
           'Việc quá hạn: ' || r.title, null, '/viec',
           'task', r.id, 'overdue:' || v_today::text) is not null then
        v_count := v_count + 1;
      end if;
    else
      v_count := v_count + public.notify_role(r.assignee_role, 'task_overdue',
        'Việc quá hạn: ' || r.title, null, '/viec',
        'task', r.id, 'overdue:' || v_today::text);
    end if;
    v_count := v_count + public.notify_role('truongphong', 'task_overdue',
      'Việc quá hạn: ' || r.title, null, '/viec',
      'task', r.id, 'overdue:' || v_today::text);
  end loop;

  -- Bài đăng ngày mai chưa được duyệt đăng: người làm và trưởng phòng
  for r in
    select id, title, owner_id, owner_role, created_by
    from public.content_items
    where status in ('y', 'lam', 'duyet') and publish_date = v_today + 1
  loop
    if r.owner_id is not null then
      if public.notify(r.owner_id, 'content_due_tomorrow',
           'Bài đăng ngày mai chưa được duyệt: ' || r.title, null, '/noi-dung',
           'content', r.id, 'publish:' || v_today::text) is not null then
        v_count := v_count + 1;
      end if;
    elsif r.owner_role is not null then
      v_count := v_count + public.notify_role(r.owner_role, 'content_due_tomorrow',
        'Bài đăng ngày mai chưa được duyệt: ' || r.title, null, '/noi-dung',
        'content', r.id, 'publish:' || v_today::text);
    elsif r.created_by is not null then
      if public.notify(r.created_by, 'content_due_tomorrow',
           'Bài đăng ngày mai chưa được duyệt: ' || r.title, null, '/noi-dung',
           'content', r.id, 'publish:' || v_today::text) is not null then
        v_count := v_count + 1;
      end if;
    end if;
    v_count := v_count + public.notify_role('truongphong', 'content_due_tomorrow',
      'Bài đăng ngày mai chưa được duyệt: ' || r.title, null, '/noi-dung',
      'content', r.id, 'publish:' || v_today::text);
  end loop;

  -- Chiến dịch đang chạy chưa nhập số liệu hôm qua
  for r in
    select c.id, c.name, c.owner_id
    from public.campaigns c
    where c.status = 'chay'
      and c.start_date <= v_today - 1
      and (c.end_date is null or c.end_date >= v_today - 1)
      and not exists (
        select 1 from public.campaign_daily cd
        where cd.campaign_id = c.id and cd.day = v_today - 1
      )
  loop
    if r.owner_id is not null then
      if public.notify(r.owner_id, 'campaign_missing_daily',
           'Chưa nhập số liệu hôm qua: ' || r.name, null,
           '/chien-dich/' || r.id::text,
           'campaign', r.id, 'missing:' || v_today::text) is not null then
        v_count := v_count + 1;
      end if;
    else
      v_count := v_count + public.notify_role('digital', 'campaign_missing_daily',
        'Chưa nhập số liệu hôm qua: ' || r.name, null,
        '/chien-dich/' || r.id::text,
        'campaign', r.id, 'missing:' || v_today::text);
    end if;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- View báo cáo (security_invoker: RLS của người đọc vẫn áp dụng).
-- Chia cho 0 trả null, giao diện hiển thị dấu gạch ngang.
-- ---------------------------------------------------------------------------
create view public.v_campaign_totals
with (security_invoker = true)
as
select
  c.id as campaign_id,
  c.project_id,
  c.name,
  c.channel_code,
  c.status,
  c.budget,
  c.start_date,
  c.end_date,
  coalesce(sum(cd.spend), 0)::bigint as spend,
  coalesce(sum(cd.impressions), 0)::bigint as impressions,
  coalesce(sum(cd.clicks), 0)::bigint as clicks,
  coalesce(sum(cd.leads), 0)::bigint as leads,
  coalesce(sum(cd.visits), 0)::bigint as visits,
  coalesce(sum(cd.deals), 0)::bigint as deals,
  coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.leads), 0) as cost_per_lead,
  coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.visits), 0) as cost_per_visit,
  coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.deals), 0) as cost_per_deal,
  sum(cd.visits)::numeric / nullif(sum(cd.leads), 0) as visit_rate,
  sum(cd.deals)::numeric / nullif(sum(cd.visits), 0) as deal_rate,
  sum(cd.clicks)::numeric / nullif(sum(cd.impressions), 0) as ctr
from public.campaigns c
left join public.campaign_daily cd on cd.campaign_id = c.id
group by c.id, c.project_id, c.name, c.channel_code, c.status,
         c.budget, c.start_date, c.end_date;

comment on view public.v_campaign_totals is 'Tổng số liệu từng chiến dịch kèm chi phí mỗi khách/đến xem/giao dịch';

-- Ngân sách từng dự án theo nhóm: đã chi của nhóm qc lấy từ số liệu
-- chiến dịch, các nhóm còn lại lấy từ expenses.
create view public.v_project_budget
with (security_invoker = true)
as
select
  pb.project_id,
  p.name as project_name,
  pb.grp,
  pb.planned,
  case when pb.grp = 'qc'
       then coalesce(qc.spend, 0)
       else coalesce(ex.spent, 0)
  end::bigint as spent,
  (pb.planned - case when pb.grp = 'qc'
                     then coalesce(qc.spend, 0)
                     else coalesce(ex.spent, 0)
                end)::bigint as remaining,
  (case when pb.grp = 'qc'
        then coalesce(qc.spend, 0)
        else coalesce(ex.spent, 0)
   end)::numeric / nullif(pb.planned, 0) as pct_spent
from public.project_budgets pb
join public.projects p on p.id = pb.project_id
left join (
  select c.project_id, sum(cd.spend)::bigint as spend
  from public.campaign_daily cd
  join public.campaigns c on c.id = cd.campaign_id
  group by c.project_id
) qc on qc.project_id = pb.project_id
left join (
  select project_id, grp, sum(amount)::bigint as spent
  from public.expenses
  group by project_id, grp
) ex on ex.project_id = pb.project_id and ex.grp = pb.grp;

comment on view public.v_project_budget is 'Kế hoạch/đã chi/còn lại theo dự án và nhóm ngân sách';

-- ---------------------------------------------------------------------------
-- Hàm báo cáo kỳ: tính trên campaign_daily.day trong khoảng [p_from, p_to]
-- nên kỳ bất kỳ (01-15 hàng tháng, theo giai đoạn) đều đúng.
-- p_project trống nghĩa là mọi dự án.
-- ---------------------------------------------------------------------------
create function public.report_period(
  p_from date,
  p_to date,
  p_project uuid default null
)
returns table (
  project_id uuid,
  project_name text,
  spend bigint,
  impressions bigint,
  clicks bigint,
  leads bigint,
  visits bigint,
  deals bigint,
  cost_per_lead numeric,
  cost_per_visit numeric,
  cost_per_deal numeric,
  visit_rate numeric,
  deal_rate numeric
)
language plpgsql
stable
set search_path = public
as $$
begin
  if p_from > p_to then
    raise exception 'Ngày bắt đầu kỳ phải trước hoặc bằng ngày kết thúc kỳ';
  end if;
  return query
  select
    p.id,
    p.name,
    coalesce(sum(cd.spend), 0)::bigint,
    coalesce(sum(cd.impressions), 0)::bigint,
    coalesce(sum(cd.clicks), 0)::bigint,
    coalesce(sum(cd.leads), 0)::bigint,
    coalesce(sum(cd.visits), 0)::bigint,
    coalesce(sum(cd.deals), 0)::bigint,
    coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.leads), 0),
    coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.visits), 0),
    coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.deals), 0),
    sum(cd.visits)::numeric / nullif(sum(cd.leads), 0),
    sum(cd.deals)::numeric / nullif(sum(cd.visits), 0)
  from public.projects p
  left join public.campaigns c on c.project_id = p.id
  left join public.campaign_daily cd
    on cd.campaign_id = c.id and cd.day between p_from and p_to
  where p_project is null or p.id = p_project
  group by p.id, p.name
  order by p.name;
end;
$$;

create function public.report_period_by_channel(
  p_from date,
  p_to date,
  p_project uuid default null
)
returns table (
  channel_code text,
  spend bigint,
  impressions bigint,
  clicks bigint,
  leads bigint,
  visits bigint,
  deals bigint,
  cost_per_lead numeric,
  cost_per_visit numeric,
  cost_per_deal numeric,
  visit_rate numeric,
  deal_rate numeric
)
language plpgsql
stable
set search_path = public
as $$
begin
  if p_from > p_to then
    raise exception 'Ngày bắt đầu kỳ phải trước hoặc bằng ngày kết thúc kỳ';
  end if;
  return query
  select
    c.channel_code,
    coalesce(sum(cd.spend), 0)::bigint,
    coalesce(sum(cd.impressions), 0)::bigint,
    coalesce(sum(cd.clicks), 0)::bigint,
    coalesce(sum(cd.leads), 0)::bigint,
    coalesce(sum(cd.visits), 0)::bigint,
    coalesce(sum(cd.deals), 0)::bigint,
    coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.leads), 0),
    coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.visits), 0),
    coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.deals), 0),
    sum(cd.visits)::numeric / nullif(sum(cd.leads), 0),
    sum(cd.deals)::numeric / nullif(sum(cd.visits), 0)
  from public.campaigns c
  join public.campaign_daily cd
    on cd.campaign_id = c.id and cd.day between p_from and p_to
  where p_project is null or c.project_id = p_project
  group by c.channel_code
  order by sum(cd.spend) desc;
end;
$$;

create function public.report_daily(
  p_from date,
  p_to date,
  p_project uuid default null
)
returns table (
  day date,
  spend bigint,
  impressions bigint,
  clicks bigint,
  leads bigint,
  visits bigint,
  deals bigint,
  cost_per_lead numeric,
  cost_per_visit numeric,
  cost_per_deal numeric
)
language plpgsql
stable
set search_path = public
as $$
begin
  if p_from > p_to then
    raise exception 'Ngày bắt đầu kỳ phải trước hoặc bằng ngày kết thúc kỳ';
  end if;
  return query
  select
    d.day::date,
    coalesce(sum(cd.spend), 0)::bigint,
    coalesce(sum(cd.impressions), 0)::bigint,
    coalesce(sum(cd.clicks), 0)::bigint,
    coalesce(sum(cd.leads), 0)::bigint,
    coalesce(sum(cd.visits), 0)::bigint,
    coalesce(sum(cd.deals), 0)::bigint,
    coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.leads), 0),
    coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.visits), 0),
    coalesce(sum(cd.spend), 0)::numeric / nullif(sum(cd.deals), 0)
  from generate_series(p_from, p_to, interval '1 day') as d (day)
  left join public.campaigns c
    on p_project is null or c.project_id = p_project
  left join public.campaign_daily cd
    on cd.campaign_id = c.id and cd.day = d.day::date
  group by d.day
  order by d.day;
end;
$$;

-- ---------------------------------------------------------------------------
-- Trigger phụ trợ nhỏ.
-- ---------------------------------------------------------------------------
-- Bình luận sửa nội dung thì ghi edited_at.
create function public.comments_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  return new;
end;
$$;

create trigger comments_touch
  before update on public.comments
  for each row execute function public.comments_touch();

-- Tích xong mục bộ công cụ / mục chuẩn bị thì ghi người tích và thời điểm;
-- bỏ tích thì xóa hai trường đó.
create function public.done_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.done and not old.done then
    new.done_by := coalesce(new.done_by, auth.uid());
    new.done_at := coalesce(new.done_at, now());
  elsif not new.done and old.done then
    new.done_by := null;
    new.done_at := null;
  end if;
  return new;
end;
$$;

create trigger kit_items_done_touch
  before update on public.kit_items
  for each row execute function public.done_touch();
create trigger event_checklist_done_touch
  before update on public.event_checklist
  for each row execute function public.done_touch();

-- Dự án đã lưu trữ không đổi giai đoạn (mục 8.4).
create function public.projects_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null and old.archived
     and new.phase is distinct from old.phase then
    raise exception 'Dự án đã lưu trữ, không đổi giai đoạn được';
  end if;
  return new;
end;
$$;

create trigger projects_guard
  before update on public.projects
  for each row execute function public.projects_guard();

-- Thông báo: chủ sở hữu chỉ đánh dấu đã đọc, không sửa nội dung.
create function public.notifications_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null
     and (to_jsonb(new) - 'read_at' - 'updated_at')
         is distinct from (to_jsonb(old) - 'read_at' - 'updated_at') then
    raise exception 'Chỉ đánh dấu đã đọc được thông báo, không sửa nội dung';
  end if;
  return new;
end;
$$;

create trigger notifications_guard
  before update on public.notifications
  for each row execute function public.notifications_guard();

-- ---------------------------------------------------------------------------
-- Storage: hai bucket riêng tư.
-- attachments: entity_type/entity_id/tên-tệp, tối đa 25 MB.
-- moodboards: board_id/tên-tệp, ảnh jpg/png/webp tối đa 10 MB.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('attachments', 'attachments', false, 26214400, null),
  ('moodboards', 'moodboards', false, 10485760,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- attachments: người đang hoạt động đọc và tải lên;
-- người tải lên (owner) và trưởng phòng xóa.
drop policy if exists attachments_storage_select on storage.objects;
create policy attachments_storage_select on storage.objects
  for select to authenticated
  using (bucket_id = 'attachments' and public.is_active_user());

drop policy if exists attachments_storage_insert on storage.objects;
create policy attachments_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'attachments' and public.is_active_user());

drop policy if exists attachments_storage_delete on storage.objects;
create policy attachments_storage_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'attachments'
    and public.is_active_user()
    and (owner = auth.uid() or public.is_super_admin())
  );

-- moodboards: mọi người đang hoạt động đọc; ghi/xóa chỉ chủ bảng
-- (thư mục đầu của đường dẫn là board_id) và trưởng phòng.
drop policy if exists moodboards_storage_select on storage.objects;
create policy moodboards_storage_select on storage.objects
  for select to authenticated
  using (bucket_id = 'moodboards' and public.is_active_user());

drop policy if exists moodboards_storage_insert on storage.objects;
create policy moodboards_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'moodboards'
    and public.is_active_user()
    and (
      public.is_super_admin()
      or exists (
        select 1 from public.moodboards mb
        where mb.id::text = (storage.foldername(name))[1]
          and mb.owner_id = auth.uid()
      )
    )
  );

drop policy if exists moodboards_storage_update on storage.objects;
create policy moodboards_storage_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'moodboards'
    and public.is_active_user()
    and (
      public.is_super_admin()
      or exists (
        select 1 from public.moodboards mb
        where mb.id::text = (storage.foldername(name))[1]
          and mb.owner_id = auth.uid()
      )
    )
  )
  with check (
    bucket_id = 'moodboards'
    and public.is_active_user()
    and (
      public.is_super_admin()
      or exists (
        select 1 from public.moodboards mb
        where mb.id::text = (storage.foldername(name))[1]
          and mb.owner_id = auth.uid()
      )
    )
  );

drop policy if exists moodboards_storage_delete on storage.objects;
create policy moodboards_storage_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'moodboards'
    and public.is_active_user()
    and (
      public.is_super_admin()
      or exists (
        select 1 from public.moodboards mb
        where mb.id::text = (storage.foldername(name))[1]
          and mb.owner_id = auth.uid()
      )
    )
  );

-- ---------------------------------------------------------------------------
-- Quyền gọi hàm: hàm nội bộ (notify, digest, trigger) không mở cho
-- người dùng qua API; apply_task_pack và hàm báo cáo mở cho authenticated
-- (bên trong vẫn kiểm vai trò / RLS của người đọc).
-- ---------------------------------------------------------------------------
revoke execute on function public.notify(uuid, text, text, text, text, text, uuid, text)
  from public, anon, authenticated;
revoke execute on function public.notify_role(public.app_role, text, text, text, text, text, uuid, text)
  from public, anon, authenticated;
revoke execute on function public.notify_all(text, text, text, text, text, uuid, text)
  from public, anon, authenticated;
revoke execute on function public.check_budget_threshold(uuid, public.budget_group)
  from public, anon, authenticated;
revoke execute on function public.daily_digest() from public, anon, authenticated;
grant execute on function public.daily_digest() to service_role;

grant execute on function public.apply_task_pack(uuid, uuid, date)
  to authenticated, service_role;
grant execute on function public.report_period(date, date, uuid)
  to authenticated, service_role;
grant execute on function public.report_period_by_channel(date, date, uuid)
  to authenticated, service_role;
grant execute on function public.report_daily(date, date, uuid)
  to authenticated, service_role;

grant select on public.v_campaign_totals to authenticated, service_role;
grant select on public.v_project_budget to authenticated, service_role;
