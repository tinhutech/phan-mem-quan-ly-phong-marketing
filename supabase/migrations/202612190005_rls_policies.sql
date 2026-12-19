-- 202612190005_rls_policies.sql
-- Bảo mật theo hàng (spec mục 6, ma trận quyền mục 3).
-- Nguyên tắc: người đang hoạt động đọc được hầu hết dữ liệu,
-- ghi theo vai trò, trưởng phòng (is_super_admin) toàn quyền.
-- Người chưa đăng nhập hoặc tài khoản bị khóa không đọc/ghi được gì
-- vì current_app_role() trả null. Luật chuyển trạng thái do trigger
-- ở migration 006 kiểm, vì RLS không kiểm được giá trị cột cũ/mới.

-- Bật RLS trên mọi bảng trong public.
alter table public.profiles enable row level security;
alter table public.catalog enable row level security;
alter table public.projects enable row level security;
alter table public.project_budgets enable row level security;
alter table public.expenses enable row level security;
alter table public.kit_items enable row level security;
alter table public.task_packs enable row level security;
alter table public.task_pack_items enable row level security;
alter table public.tasks enable row level security;
alter table public.comments enable row level security;
alter table public.attachments enable row level security;
alter table public.content_items enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_daily enable row level security;
alter table public.events enable row level security;
alter table public.event_checklist enable row level security;
alter table public.partners enable row level security;
alter table public.project_partners enable row level security;
alter table public.proposals enable row level security;
alter table public.moodboards enable row level security;
alter table public.moodboard_items enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_log enable row level security;

-- Quyền ở mức bảng cho vai trò authenticated của Supabase;
-- dòng nào đọc/ghi được vẫn do policy bên dưới quyết định.
-- anon không được cấp quyền gì.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.current_app_role() to authenticated, service_role;
grant execute on function public.is_super_admin() to authenticated, service_role;
grant execute on function public.has_role(public.app_role[]) to authenticated, service_role;
grant execute on function public.is_active_user() to authenticated, service_role;
grant execute on function public.role_label(public.app_role) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- profiles: mọi người đọc; không ai thêm qua API (chỉ máy chủ dùng
-- service role tạo tài khoản, trigger handle_new_user tạo dòng hồ sơ);
-- bản thân sửa họ tên/điện thoại/ảnh, trưởng phòng sửa mọi cột
-- (profiles_guard chặn người thường đổi role/is_active);
-- không xóa, khóa tài khoản thay cho xóa.
-- ---------------------------------------------------------------------------
create policy profiles_select on public.profiles
  for select to authenticated
  using (public.is_active_user());

create policy profiles_update on public.profiles
  for update to authenticated
  using (public.is_active_user() and (public.is_super_admin() or id = auth.uid()))
  with check (public.is_active_user() and (public.is_super_admin() or id = auth.uid()));

-- catalog: mọi người đọc, chỉ trưởng phòng sửa danh mục.
create policy catalog_select on public.catalog
  for select to authenticated
  using (public.is_active_user());

create policy catalog_insert on public.catalog
  for insert to authenticated
  with check (public.is_super_admin());

create policy catalog_update on public.catalog
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy catalog_delete on public.catalog
  for delete to authenticated
  using (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- projects, project_budgets, kit_items:
-- thêm/sửa trưởng phòng + marketing tổng hợp, xóa chỉ trưởng phòng.
-- ---------------------------------------------------------------------------
create policy projects_select on public.projects
  for select to authenticated
  using (public.is_active_user());

create policy projects_insert on public.projects
  for insert to authenticated
  with check (public.has_role(array['truongphong', 'tonghop']::public.app_role[]));

create policy projects_update on public.projects
  for update to authenticated
  using (public.has_role(array['truongphong', 'tonghop']::public.app_role[]))
  with check (public.has_role(array['truongphong', 'tonghop']::public.app_role[]));

create policy projects_delete on public.projects
  for delete to authenticated
  using (public.is_super_admin());

create policy project_budgets_select on public.project_budgets
  for select to authenticated
  using (public.is_active_user());

create policy project_budgets_insert on public.project_budgets
  for insert to authenticated
  with check (public.has_role(array['truongphong', 'tonghop']::public.app_role[]));

create policy project_budgets_update on public.project_budgets
  for update to authenticated
  using (public.has_role(array['truongphong', 'tonghop']::public.app_role[]))
  with check (public.has_role(array['truongphong', 'tonghop']::public.app_role[]));

create policy project_budgets_delete on public.project_budgets
  for delete to authenticated
  using (public.is_super_admin());

create policy kit_items_select on public.kit_items
  for select to authenticated
  using (public.is_active_user());

create policy kit_items_insert on public.kit_items
  for insert to authenticated
  with check (public.has_role(array['truongphong', 'tonghop']::public.app_role[]));

create policy kit_items_update on public.kit_items
  for update to authenticated
  using (public.has_role(array['truongphong', 'tonghop']::public.app_role[]))
  with check (public.has_role(array['truongphong', 'tonghop']::public.app_role[]));

create policy kit_items_delete on public.kit_items
  for delete to authenticated
  using (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- expenses: trưởng phòng + tổng hợp nhập mọi chi phí;
-- tổ chức sự kiện chỉ nhập/sửa chi phí sự kiện (có event_id) do mình tạo;
-- xóa chỉ trưởng phòng.
-- ---------------------------------------------------------------------------
create policy expenses_select on public.expenses
  for select to authenticated
  using (public.is_active_user());

create policy expenses_insert on public.expenses
  for insert to authenticated
  with check (
    public.has_role(array['truongphong', 'tonghop']::public.app_role[])
    or (public.has_role(array['sukien']::public.app_role[])
        and event_id is not null and created_by = auth.uid())
  );

create policy expenses_update on public.expenses
  for update to authenticated
  using (
    public.has_role(array['truongphong', 'tonghop']::public.app_role[])
    or (public.has_role(array['sukien']::public.app_role[]) and created_by = auth.uid())
  )
  with check (
    public.has_role(array['truongphong', 'tonghop']::public.app_role[])
    or (public.has_role(array['sukien']::public.app_role[])
        and created_by = auth.uid() and event_id is not null)
  );

create policy expenses_delete on public.expenses
  for delete to authenticated
  using (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- task_packs, task_pack_items: mọi người đọc, chỉ trưởng phòng sửa gói mẫu.
-- (Tổng hợp được tạo việc từ gói qua apply_task_pack, không sửa gói.)
-- ---------------------------------------------------------------------------
create policy task_packs_select on public.task_packs
  for select to authenticated
  using (public.is_active_user());

create policy task_packs_insert on public.task_packs
  for insert to authenticated
  with check (public.is_super_admin());

create policy task_packs_update on public.task_packs
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy task_packs_delete on public.task_packs
  for delete to authenticated
  using (public.is_super_admin());

create policy task_pack_items_select on public.task_pack_items
  for select to authenticated
  using (public.is_active_user());

create policy task_pack_items_insert on public.task_pack_items
  for insert to authenticated
  with check (public.is_super_admin());

create policy task_pack_items_update on public.task_pack_items
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy task_pack_items_delete on public.task_pack_items
  for delete to authenticated
  using (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- tasks: mọi người tạo việc (created_by là chính mình) và giao cho bất kỳ ai.
-- Sửa: trưởng phòng, người tạo, người được giao; việc chưa có người thì
-- người cùng vai trò được giao sửa/nhận được. Xóa chỉ trưởng phòng.
-- Duyệt xong/trả lại/mở lại do tasks_guard kiểm theo trạng thái.
-- ---------------------------------------------------------------------------
create policy tasks_select on public.tasks
  for select to authenticated
  using (public.is_active_user());

create policy tasks_insert on public.tasks
  for insert to authenticated
  with check (public.is_active_user() and created_by = auth.uid());

create policy tasks_update on public.tasks
  for update to authenticated
  using (
    public.is_active_user()
    and (public.is_super_admin()
         or created_by = auth.uid()
         or assignee_id = auth.uid()
         or (assignee_id is null and assignee_role = public.current_app_role()))
  )
  with check (
    public.is_active_user()
    and (public.is_super_admin()
         or created_by = auth.uid()
         or assignee_id = auth.uid()
         or (assignee_id is null and assignee_role = public.current_app_role()))
  );

create policy tasks_delete on public.tasks
  for delete to authenticated
  using (public.is_super_admin());

-- comments: mọi người bình luận; tác giả sửa/xóa của mình,
-- trưởng phòng xóa mọi bình luận.
create policy comments_select on public.comments
  for select to authenticated
  using (public.is_active_user());

create policy comments_insert on public.comments
  for insert to authenticated
  with check (public.is_active_user() and author_id = auth.uid());

create policy comments_update on public.comments
  for update to authenticated
  using (public.is_active_user() and author_id = auth.uid())
  with check (public.is_active_user() and author_id = auth.uid());

create policy comments_delete on public.comments
  for delete to authenticated
  using (public.is_active_user() and (public.is_super_admin() or author_id = auth.uid()));

-- attachments: mọi người tải lên; không sửa; người tải lên/trưởng phòng xóa.
create policy attachments_select on public.attachments
  for select to authenticated
  using (public.is_active_user());

create policy attachments_insert on public.attachments
  for insert to authenticated
  with check (public.is_active_user() and uploaded_by = auth.uid());

create policy attachments_delete on public.attachments
  for delete to authenticated
  using (public.is_active_user() and (public.is_super_admin() or uploaded_by = auth.uid()));

-- ---------------------------------------------------------------------------
-- content_items: mọi người thêm bài; sửa trưởng phòng, người tạo, người làm;
-- xóa chỉ trưởng phòng. Duyệt/đăng do content_guard kiểm.
-- ---------------------------------------------------------------------------
create policy content_items_select on public.content_items
  for select to authenticated
  using (public.is_active_user());

create policy content_items_insert on public.content_items
  for insert to authenticated
  with check (public.is_active_user() and created_by = auth.uid());

create policy content_items_update on public.content_items
  for update to authenticated
  using (
    public.is_active_user()
    and (public.is_super_admin() or created_by = auth.uid() or owner_id = auth.uid())
  )
  with check (
    public.is_active_user()
    and (public.is_super_admin() or created_by = auth.uid() or owner_id = auth.uid())
  );

create policy content_items_delete on public.content_items
  for delete to authenticated
  using (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- campaigns: tạo trưởng phòng + Digital; sửa thêm tổng hợp; xóa trưởng phòng.
-- campaign_daily: nhập/sửa trưởng phòng, Digital, tổng hợp; xóa trưởng phòng.
-- ---------------------------------------------------------------------------
create policy campaigns_select on public.campaigns
  for select to authenticated
  using (public.is_active_user());

create policy campaigns_insert on public.campaigns
  for insert to authenticated
  with check (public.has_role(array['truongphong', 'digital']::public.app_role[]));

create policy campaigns_update on public.campaigns
  for update to authenticated
  using (public.has_role(array['truongphong', 'digital', 'tonghop']::public.app_role[]))
  with check (public.has_role(array['truongphong', 'digital', 'tonghop']::public.app_role[]));

create policy campaigns_delete on public.campaigns
  for delete to authenticated
  using (public.is_super_admin());

create policy campaign_daily_select on public.campaign_daily
  for select to authenticated
  using (public.is_active_user());

create policy campaign_daily_insert on public.campaign_daily
  for insert to authenticated
  with check (public.has_role(array['truongphong', 'digital', 'tonghop']::public.app_role[]));

create policy campaign_daily_update on public.campaign_daily
  for update to authenticated
  using (public.has_role(array['truongphong', 'digital', 'tonghop']::public.app_role[]))
  with check (public.has_role(array['truongphong', 'digital', 'tonghop']::public.app_role[]));

create policy campaign_daily_delete on public.campaign_daily
  for delete to authenticated
  using (public.is_super_admin());

-- events, event_checklist: trưởng phòng + tổ chức sự kiện ghi, xóa trưởng phòng.
create policy events_select on public.events
  for select to authenticated
  using (public.is_active_user());

create policy events_insert on public.events
  for insert to authenticated
  with check (public.has_role(array['truongphong', 'sukien']::public.app_role[]));

create policy events_update on public.events
  for update to authenticated
  using (public.has_role(array['truongphong', 'sukien']::public.app_role[]))
  with check (public.has_role(array['truongphong', 'sukien']::public.app_role[]));

create policy events_delete on public.events
  for delete to authenticated
  using (public.is_super_admin());

create policy event_checklist_select on public.event_checklist
  for select to authenticated
  using (public.is_active_user());

create policy event_checklist_insert on public.event_checklist
  for insert to authenticated
  with check (public.has_role(array['truongphong', 'sukien']::public.app_role[]));

create policy event_checklist_update on public.event_checklist
  for update to authenticated
  using (public.has_role(array['truongphong', 'sukien']::public.app_role[]))
  with check (public.has_role(array['truongphong', 'sukien']::public.app_role[]));

create policy event_checklist_delete on public.event_checklist
  for delete to authenticated
  using (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- partners, project_partners: thêm/sửa trưởng phòng, Digital, Content,
-- tổng hợp, sự kiện (thiết kế/dựng phim chỉ xem); xóa chỉ trưởng phòng.
-- ---------------------------------------------------------------------------
create policy partners_select on public.partners
  for select to authenticated
  using (public.is_active_user());

create policy partners_insert on public.partners
  for insert to authenticated
  with check (public.has_role(
    array['truongphong', 'digital', 'noidung', 'tonghop', 'sukien']::public.app_role[]));

create policy partners_update on public.partners
  for update to authenticated
  using (public.has_role(
    array['truongphong', 'digital', 'noidung', 'tonghop', 'sukien']::public.app_role[]))
  with check (public.has_role(
    array['truongphong', 'digital', 'noidung', 'tonghop', 'sukien']::public.app_role[]));

create policy partners_delete on public.partners
  for delete to authenticated
  using (public.is_super_admin());

create policy project_partners_select on public.project_partners
  for select to authenticated
  using (public.is_active_user());

create policy project_partners_insert on public.project_partners
  for insert to authenticated
  with check (public.has_role(
    array['truongphong', 'digital', 'noidung', 'tonghop', 'sukien']::public.app_role[]));

create policy project_partners_update on public.project_partners
  for update to authenticated
  using (public.has_role(
    array['truongphong', 'digital', 'noidung', 'tonghop', 'sukien']::public.app_role[]))
  with check (public.has_role(
    array['truongphong', 'digital', 'noidung', 'tonghop', 'sukien']::public.app_role[]));

create policy project_partners_delete on public.project_partners
  for delete to authenticated
  using (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- proposals: mọi người soạn tờ trình của mình. Tác giả chỉ sửa khi tờ trình
-- đang soạn (soan) hoặc không duyệt (khong_duyet, để soạn lại);
-- bước chuyển trạng thái do proposals_guard kiểm nên with check chỉ cần
-- giữ đúng tác giả. Trưởng phòng sửa mọi lúc, xóa chỉ trưởng phòng.
-- ---------------------------------------------------------------------------
create policy proposals_select on public.proposals
  for select to authenticated
  using (public.is_active_user());

create policy proposals_insert on public.proposals
  for insert to authenticated
  with check (public.is_active_user() and author_id = auth.uid());

create policy proposals_update on public.proposals
  for update to authenticated
  using (
    public.is_active_user()
    and (public.is_super_admin()
         or (author_id = auth.uid() and status in ('soan', 'khong_duyet')))
  )
  with check (
    public.is_active_user()
    and (public.is_super_admin() or author_id = auth.uid())
  );

create policy proposals_delete on public.proposals
  for delete to authenticated
  using (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- moodboards: mọi người tạo bảng của mình; chủ bảng/trưởng phòng sửa, xóa.
-- moodboard_items: chỉ chủ bảng/trưởng phòng thêm, sửa, xóa mục.
-- ---------------------------------------------------------------------------
create policy moodboards_select on public.moodboards
  for select to authenticated
  using (public.is_active_user());

create policy moodboards_insert on public.moodboards
  for insert to authenticated
  with check (public.is_active_user() and owner_id = auth.uid());

create policy moodboards_update on public.moodboards
  for update to authenticated
  using (public.is_active_user() and (public.is_super_admin() or owner_id = auth.uid()))
  with check (public.is_active_user() and (public.is_super_admin() or owner_id = auth.uid()));

create policy moodboards_delete on public.moodboards
  for delete to authenticated
  using (public.is_active_user() and (public.is_super_admin() or owner_id = auth.uid()));

create policy moodboard_items_select on public.moodboard_items
  for select to authenticated
  using (public.is_active_user());

create policy moodboard_items_insert on public.moodboard_items
  for insert to authenticated
  with check (
    public.is_active_user()
    and (public.is_super_admin() or exists (
        select 1 from public.moodboards mb
        where mb.id = board_id and mb.owner_id = auth.uid()
      ))
  );

create policy moodboard_items_update on public.moodboard_items
  for update to authenticated
  using (
    public.is_active_user()
    and (public.is_super_admin() or exists (
        select 1 from public.moodboards mb
        where mb.id = board_id and mb.owner_id = auth.uid()
      ))
  )
  with check (
    public.is_active_user()
    and (public.is_super_admin() or exists (
        select 1 from public.moodboards mb
        where mb.id = board_id and mb.owner_id = auth.uid()
      ))
  );

create policy moodboard_items_delete on public.moodboard_items
  for delete to authenticated
  using (
    public.is_active_user()
    and (public.is_super_admin() or exists (
        select 1 from public.moodboards mb
        where mb.id = board_id and mb.owner_id = auth.uid()
      ))
  );

-- ---------------------------------------------------------------------------
-- notifications: chỉ chủ sở hữu đọc, đánh dấu đã đọc, xóa.
-- Không có policy thêm: chỉ hàm notify() (security definer) ghi được.
-- ---------------------------------------------------------------------------
create policy notifications_select on public.notifications
  for select to authenticated
  using (public.is_active_user() and user_id = auth.uid());

create policy notifications_update on public.notifications
  for update to authenticated
  using (public.is_active_user() and user_id = auth.uid())
  with check (public.is_active_user() and user_id = auth.uid());

create policy notifications_delete on public.notifications
  for delete to authenticated
  using (public.is_active_user() and user_id = auth.uid());

-- activity_log: chỉ trưởng phòng đọc; không ai thêm/sửa/xóa qua API
-- (chỉ trigger log_activity ghi, bằng quyền chủ hàm).
create policy activity_log_select on public.activity_log
  for select to authenticated
  using (public.is_super_admin());
