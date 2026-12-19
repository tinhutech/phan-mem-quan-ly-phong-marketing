-- seed.sql — dữ liệu đầu theo spec mục 9.1.
-- Chạy lại nhiều lần được (on conflict / kiểm tra tồn tại trước khi thêm).
-- Không chứa tài khoản (trưởng phòng đầu tiên tạo bằng
-- scripts/create-super-admin.ts), không chứa tên dự án thật.

-- ---------------------------------------------------------------------------
-- Danh mục (catalog)
-- ---------------------------------------------------------------------------
insert into public.catalog (kind, code, label, sort) values
  -- Loại việc
  ('task_type', 'thietke', 'Thiết kế', 1),
  ('task_type', 'video', 'Dựng phim', 2),
  ('task_type', 'viet', 'Viết nội dung', 3),
  ('task_type', 'qc', 'Chạy quảng cáo', 4),
  ('task_type', 'web', 'Trang web dự án', 5),
  ('task_type', 'sukien', 'Sự kiện', 6),
  ('task_type', 'baocao', 'Báo cáo', 7),
  ('task_type', 'nghiencuu', 'Nghiên cứu thị trường', 8),
  ('task_type', 'khac', 'Khác', 9),
  -- Dạng bài
  ('content_kind', 'baiviet', 'Bài viết', 1),
  ('content_kind', 'kichban', 'Kịch bản video', 2),
  ('content_kind', 'anh', 'Ảnh', 3),
  ('content_kind', 'video', 'Video ngắn', 4),
  ('content_kind', 'baibao', 'Bài báo', 5),
  ('content_kind', 'thu', 'Thư gửi khách', 6),
  -- Kênh
  ('channel', 'facebook', 'Facebook', 1),
  ('channel', 'tiktok', 'TikTok', 2),
  ('channel', 'zalo', 'Zalo', 3),
  ('channel', 'google', 'Google', 4),
  ('channel', 'web', 'Trang web dự án', 5),
  ('channel', 'bao', 'Báo chí', 6),
  ('channel', 'email', 'Thư điện tử', 7),
  -- Loại đối tác
  ('partner_kind', 'nhathau', 'Nhà thầu sự kiện', 1),
  ('partner_kind', 'sanxuat', 'Đơn vị sản xuất ảnh, phim', 2),
  ('partner_kind', 'web', 'Nhà cung cấp trang web', 3),
  ('partner_kind', 'sabanao', 'Sa bàn ảo', 4),
  ('partner_kind', 'bao', 'Báo chí', 5),
  ('partner_kind', 'kol', 'Người có ảnh hưởng', 6),
  ('partner_kind', 'in', 'In ấn', 7),
  -- Loại tờ trình
  ('proposal_kind', 'kehoach', 'Kế hoạch', 1),
  ('proposal_kind', 'ngansach', 'Đề xuất ngân sách', 2),
  ('proposal_kind', 'sukien', 'Sự kiện', 3),
  ('proposal_kind', 'khac', 'Khác', 4),
  -- Mục bộ công cụ bán hàng mẫu (sao chép vào kit_items khi tạo dự án)
  ('kit_template', 'bang_gia', 'Bảng giá và chính sách', 1),
  ('kit_template', 'to_roi', 'Tờ rơi và ấn phẩm giới thiệu', 2),
  ('kit_template', 'anh_phoi_canh', 'Ảnh phối cảnh', 3),
  ('kit_template', 'video_gioi_thieu', 'Video giới thiệu', 4),
  ('kit_template', 'trang_web', 'Trang web dự án', 5),
  ('kit_template', 'sa_ban_ao', 'Sa bàn ảo hoặc tham quan 360 độ', 6),
  ('kit_template', 'tai_lieu_kinh_doanh', 'Tài liệu cho nhân viên kinh doanh', 7),
  ('kit_template', 'bien_hieu', 'Biển hiệu', 8),
  ('kit_template', 'bo_nhan_dien', 'Bộ nhận diện dự án', 9),
  ('kit_template', 'thong_diep', 'Thông điệp và bộ kịch bản video mẫu', 10),
  -- Mục soát quy định trước khi gửi duyệt bài
  ('policy_check', 'gia_chinh_sach',
   'Không nêu giá hay chính sách chưa được chủ đầu tư duyệt', 1),
  ('policy_check', 'tu_han_che',
   'Không dùng từ bị nền tảng hạn chế', 2),
  ('policy_check', 'phap_ly',
   'Thông tin pháp lý đúng với hồ sơ đã duyệt', 3),
  ('policy_check', 'kenh_dang_ky',
   'Kênh đăng đã được chủ đầu tư đăng ký', 4),
  ('policy_check', 'ban_quyen',
   'Hình ảnh, nhạc có quyền sử dụng', 5)
on conflict (kind, code) do nothing;

-- ---------------------------------------------------------------------------
-- Bốn gói việc mẫu (mục 9.1). Hạn của từng dòng việc =
-- ngày mốc + offset_days (âm là trước ngày mốc).
-- ---------------------------------------------------------------------------
insert into public.task_packs (name, anchor_label, description) values
  ('Chuẩn bị mở bán', 'Ngày mở bán',
   'Các việc cần xong trước ngày mở bán dự án'),
  ('Tổ chức sự kiện', 'Ngày sự kiện',
   'Các việc chuẩn bị và tổng kết một sự kiện'),
  ('Việc hằng tuần', 'Thứ Hai của tuần',
   'Việc lặp lại mỗi tuần của phòng marketing'),
  ('Truyền thông 60 ngày', 'Ngày mở bán',
   'Đợt truyền thông 60 ngày trước và sau mở bán')
on conflict (name) do nothing;

-- Gói 1: Chuẩn bị mở bán (mốc: ngày mở bán)
insert into public.task_pack_items
  (pack_id, title, type_code, assignee_role, offset_days, note, sort)
select p.id, v.title, v.type_code, v.assignee_role::public.app_role,
       v.offset_days, v.note, v.sort
from public.task_packs p
cross join (values
  ('Nghiên cứu thị trường và đối thủ', 'nghiencuu', 'tonghop', -90, null, 1),
  ('Kế hoạch truyền thông tổng thể', 'khac', 'tonghop', -75, null, 2),
  ('Bộ nhận diện dự án', 'thietke', 'thietke', -70, null, 3),
  ('Thông điệp và kịch bản video mẫu', 'viet', 'noidung', -60, null, 4),
  ('Trang web dự án', 'web', 'digital', -45, null, 5),
  ('Ảnh phối cảnh và ấn phẩm', 'thietke', 'thietke', -40, null, 6),
  ('Video giới thiệu', 'video', 'dungphim', -30, null, 7),
  ('Bảng giá và chính sách gửi chủ đầu tư duyệt', 'khac', 'tonghop', -21, null, 8),
  ('Chiến dịch quảng cáo trước mở bán', 'qc', 'digital', -14, null, 9),
  ('Bộ công cụ bán hàng bàn giao kinh doanh', 'khac', 'tonghop', -7, null, 10)
) as v (title, type_code, assignee_role, offset_days, note, sort)
where p.name = 'Chuẩn bị mở bán'
  and not exists (
    select 1 from public.task_pack_items i
    where i.pack_id = p.id and i.title = v.title and i.offset_days = v.offset_days
  );

-- Gói 2: Tổ chức sự kiện (mốc: ngày sự kiện)
insert into public.task_pack_items
  (pack_id, title, type_code, assignee_role, offset_days, note, sort)
select p.id, v.title, v.type_code, v.assignee_role::public.app_role,
       v.offset_days, v.note, v.sort
from public.task_packs p
cross join (values
  ('Chốt chương trình và địa điểm', 'sukien', 'sukien', -45, null, 1),
  ('Chốt đối tác', 'sukien', 'sukien', -35, null, 2),
  ('Thiết kế nhận diện sự kiện', 'thietke', 'thietke', -28, null, 3),
  ('Kịch bản chương trình', 'viet', 'noidung', -21, null, 4),
  ('Gửi lời mời khách', 'sukien', 'sukien', -14, null, 5),
  ('Chạy quảng cáo sự kiện', 'qc', 'digital', -10, null, 6),
  ('Tổng duyệt', 'sukien', 'sukien', -2, null, 7),
  ('Báo cáo sau sự kiện', 'baocao', 'tonghop', 5, null, 8)
) as v (title, type_code, assignee_role, offset_days, note, sort)
where p.name = 'Tổ chức sự kiện'
  and not exists (
    select 1 from public.task_pack_items i
    where i.pack_id = p.id and i.title = v.title and i.offset_days = v.offset_days
  );

-- Gói 3: Việc hằng tuần (mốc: thứ Hai của tuần)
insert into public.task_pack_items
  (pack_id, title, type_code, assignee_role, offset_days, note, sort)
select p.id, v.title, v.type_code, v.assignee_role::public.app_role,
       v.offset_days, v.note, v.sort
from public.task_packs p
cross join (values
  ('Kiểm tra số liệu quảng cáo tuần trước', 'qc', 'digital', 0, null, 1),
  ('Cập nhật lịch nội dung tuần', 'viet', 'noidung', 0, null, 2),
  ('Rà ngân sách và chi phí', 'baocao', 'tonghop', 3, null, 3),
  ('Họp phòng và chốt việc tuần sau', 'khac', 'truongphong', 4, null, 4)
) as v (title, type_code, assignee_role, offset_days, note, sort)
where p.name = 'Việc hằng tuần'
  and not exists (
    select 1 from public.task_pack_items i
    where i.pack_id = p.id and i.title = v.title and i.offset_days = v.offset_days
  );

-- Gói 4: Truyền thông 60 ngày (mốc: ngày mở bán).
-- "Loạt bài giới thiệu" lặp lại mỗi 10 ngày nên tách thành 5 dòng
-- ở các mốc -50, -40, -30, -20, -10.
insert into public.task_pack_items
  (pack_id, title, type_code, assignee_role, offset_days, note, sort)
select p.id, v.title, v.type_code, v.assignee_role::public.app_role,
       v.offset_days, v.note, v.sort
from public.task_packs p
cross join (values
  ('Ra mắt thông điệp', 'viet', 'noidung', -60, null, 1),
  ('Loạt bài giới thiệu (đợt 1)', 'viet', 'noidung', -50,
   'Loạt bài giới thiệu, lặp lại mỗi 10 ngày', 2),
  ('Loạt bài giới thiệu (đợt 2)', 'viet', 'noidung', -40,
   'Loạt bài giới thiệu, lặp lại mỗi 10 ngày', 3),
  ('Loạt bài giới thiệu (đợt 3)', 'viet', 'noidung', -30,
   'Loạt bài giới thiệu, lặp lại mỗi 10 ngày', 4),
  ('Loạt bài giới thiệu (đợt 4)', 'viet', 'noidung', -20,
   'Loạt bài giới thiệu, lặp lại mỗi 10 ngày', 5),
  ('Loạt bài giới thiệu (đợt 5)', 'viet', 'noidung', -10,
   'Loạt bài giới thiệu, lặp lại mỗi 10 ngày', 6),
  ('Chuỗi video ngắn', 'video', 'dungphim', -40, null, 7),
  ('Loạt ảnh tiến độ và tiện ích', 'thietke', 'thietke', -30, null, 8),
  ('Đợt quảng cáo tăng tốc', 'qc', 'digital', -14, null, 9),
  ('Bài tổng kết đợt mở bán', 'viet', 'noidung', 7, null, 10)
) as v (title, type_code, assignee_role, offset_days, note, sort)
where p.name = 'Truyền thông 60 ngày'
  and not exists (
    select 1 from public.task_pack_items i
    where i.pack_id = p.id and i.title = v.title and i.offset_days = v.offset_days
  );
