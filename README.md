# Phần mềm quản lý phòng Marketing

Đồ án cơ sở — Nguyễn Trọng Tín (MSSV 2410060337, lớp 24TXTHH1), giảng viên hướng dẫn
ThS. Trần Ngọc Kiến Phúc.

Ứng dụng web nội bộ cho phòng marketing của chủ đầu tư bất động sản: quản lý dự án,
ngân sách theo nhóm, công việc, lịch nội dung có soát quy định và duyệt, chiến dịch
quảng cáo với số liệu theo ngày, sự kiện, đối tác, tờ trình, moodboard (bảng cảm hứng),
báo cáo kỳ xuất Excel, thông báo và nhật ký hoạt động. Bảy vai trò: trưởng phòng,
Digital marketing, Content marketing, thiết kế, dựng phim, marketing tổng hợp,
tổ chức sự kiện.

## Ảnh chụp màn hình

Ảnh chụp thật từ chương trình chạy tại máy với dữ liệu mẫu minh họa.

### Tổng quan của trưởng phòng

![Tổng quan của trưởng phòng](screenshots/02-tong-quan-truong-phong.svg)

### Danh sách dự án

![Danh sách dự án](screenshots/03-danh-sach-du-an.svg)

### Chi tiết dự án và ngân sách

![Chi tiết dự án và ngân sách](screenshots/04-chi-tiet-du-an-ngan-sach.svg)

### Bảng công việc

![Bảng công việc](screenshots/05-bang-cong-viec.svg)

### Lịch nội dung

![Lịch nội dung](screenshots/07-lich-noi-dung.svg)

### Chi tiết chiến dịch và số liệu theo ngày

![Chi tiết chiến dịch và số liệu theo ngày](screenshots/09-chi-tiet-chien-dich-so-lieu.svg)

### Moodboard, bảng cảm hứng

![Moodboard, bảng cảm hứng](screenshots/12-moodboard-bang-cam-hung.svg)

### Báo cáo kỳ

![Báo cáo kỳ](screenshots/13-bao-cao-ky.svg)

## Hai phần của chương trình (đọc kỹ trước khi chạy)

1. **Bản chạy minh họa trên máy cá nhân** — phần chạy được ngay, dùng để trình bày
   và bảo vệ đồ án. Next.js (App Router, TypeScript) + Tailwind CSS, dữ liệu lưu
   trong một tệp SQLite (`data/phong-marketing.db`, qua thư viện better-sqlite3),
   đăng nhập bằng thư điện tử và mật khẩu tự cài (băm mật khẩu bằng scrypt của Node,
   phiên đăng nhập lưu trong cookie httpOnly), phân quyền chặn ở phía máy chủ theo
   ma trận quyền của đặc tả. **Không cần Docker, không cần Supabase.**
2. **Đường triển khai Supabase/Postgres** — thư mục `supabase/` chứa migration SQL
   (kiểu liệt kê, bảng, chính sách bảo mật theo hàng RLS, trigger chuyển trạng thái,
   hàm nghiệp vụ, view báo cáo) và `supabase/seed.sql` (danh mục và 4 gói việc mẫu)
   theo đúng đặc tả. Phần này viết để khi có Docker và Supabase CLI thì chạy
   `supabase start` rồi `supabase db reset`. **Bản minh họa hiện tại chưa chạy trên
   Supabase local**; mã giao diện đang đọc/ghi SQLite. Khi chuyển sang Supabase cần
   thay lớp truy cập dữ liệu trong `src/lib/db.ts` bằng máy khách Supabase, giữ nguyên
   giao diện và các hàm thuần trong `src/lib/domain.ts`.

## Yêu cầu máy

- Node.js 20 trở lên (đã kiểm thử trên Node 24).
- pnpm 10 (cài bằng `npm install -g pnpm` nếu máy chưa có).
- Không cần Docker cho bản minh họa.

## Chạy lần đầu trên Windows

Mở PowerShell tại thư mục chương trình rồi chạy:

```powershell
pnpm install
pnpm dev
```

Sau đó mở trình duyệt vào http://localhost:3000. Lần chạy đầu tiên chương trình tự
tạo cơ sở dữ liệu và dữ liệu mẫu (3 dự án mẫu, 12 công việc, 5 bài đăng, 2 chiến dịch
với 14 ngày số liệu, 1 sự kiện, 2 tờ trình, 1 bảng cảm hứng…; ngày tháng tính tương
đối theo ngày chạy nên luôn có việc quá hạn, sắp đến hạn và sự kiện sắp tới).

Chạy bản chính thức (nhanh hơn, dùng khi bảo vệ):

```powershell
pnpm build
pnpm start
```

## Tài khoản mẫu (7 vai trò)

Mật khẩu chung: `Marketing@2026`

| Vai trò | Thư điện tử đăng nhập |
|---|---|
| Trưởng phòng | truongphong@phongmarketing.local |
| Digital marketing | digital@phongmarketing.local |
| Content marketing | noidung@phongmarketing.local |
| Thiết kế | thietke@phongmarketing.local |
| Dựng phim | dungphim@phongmarketing.local |
| Marketing tổng hợp | tonghop@phongmarketing.local |
| Tổ chức sự kiện | sukien@phongmarketing.local |

Tên người và tên dự án trong dữ liệu mẫu là tên minh họa, không phải dữ liệu thật.

## Lệnh thường dùng

| Lệnh | Việc |
|---|---|
| `pnpm dev` | Chạy bản phát triển ở http://localhost:3000 |
| `pnpm build` rồi `pnpm start` | Chạy bản chính thức |
| `pnpm test` | Chạy bộ kiểm thử đơn vị (Vitest) |
| `pnpm lint` | Kiểm tra kiểu TypeScript (`tsc --noEmit`) |
| `pnpm reset` | Xóa dữ liệu local; lần chạy sau tự tạo lại dữ liệu mẫu (dừng chương trình trước khi chạy) |
| `pnpm screenshots` | Chụp lại ảnh màn hình vào thư mục `screenshots/` (chương trình phải đang chạy) |
| `node scripts/kiem-thu-thu-cong.mjs` | Kiểm thử thủ công bằng trình duyệt thật (đăng nhập sai, chặn quyền, xuất Excel…) |

## Cấu trúc thư mục

```text
src/
  app/                  Các trang theo đường dẫn tiếng Việt
    dang-nhap/ quen-mat-khau/ doi-mat-khau/
    du-an/ viec/ noi-dung/ chien-dich/ su-kien/ doi-tac/
    to-trinh/ moodboard/ bao-cao/ thong-bao/
    quan-tri/           nguoi-dung, goi-viec, nhat-ky
    api/                tim-kiem, bao-cao/excel, tai-len (ảnh tải lên)
  components/           Thanh bên, ô tìm kiếm Ctrl K, thành phần giao diện chung
  lib/
    domain.ts           Hàm thuần: tiền, ngày, chỉ số, CSV, ma trận quyền, luồng trạng thái
    db.ts               SQLite: tạo bảng, dữ liệu mẫu, truy vấn phụ trợ
    auth.ts             Phiên đăng nhập bằng cookie httpOnly
    actions.ts          Mọi thao tác ghi, kiểm tra quyền ở phía máy chủ
    report.ts           Số liệu báo cáo kỳ dùng chung cho trang và tệp Excel
tests/domain.test.ts    Kiểm thử đơn vị cho src/lib/domain.ts
scripts/                Đặt lại dữ liệu, chụp màn hình, kiểm thử thủ công
screenshots/            Ảnh chụp màn hình thật của chương trình
supabase/
  migrations/           SQL Postgres: bảng, RLS, trigger, hàm, view
  seed.sql              Danh mục và 4 gói việc mẫu
data/                   Cơ sở dữ liệu SQLite và ảnh tải lên (tự tạo khi chạy)
```

## Đặt lại dữ liệu mẫu

Dừng chương trình (Ctrl C), chạy `pnpm reset`, rồi `pnpm dev`. Toàn bộ dữ liệu đã
nhập sẽ bị xóa và dữ liệu mẫu được tạo lại từ đầu.

## Phần Supabase (khi có Docker)

```bash
supabase start        # bật Postgres, Auth, Storage, Studio, hộp thư thử
supabase db reset     # chạy toàn bộ migration và seed.sql
```

Migration gồm 11 kiểu liệt kê, 23 bảng, chính sách RLS cho từng bảng theo ma trận
quyền, trigger giữ luồng trạng thái việc/bài/tờ trình, kiểm tra số liệu chiến dịch
theo lũy kế, sinh số hiệu tờ trình, hàm áp gói việc mẫu, hàm thông báo, view tổng
chiến dịch và ngân sách dự án, hàm báo cáo kỳ. Lưu ý: phần SQL này chưa được chạy
thử trên Supabase local trong quá trình làm đồ án (máy làm đồ án không có Docker),
cần chạy `supabase db reset` và kiểm tra lại khi triển khai thật.

## Hạn chế đã biết (nói thật)

- Bản minh họa dùng SQLite một tệp, phù hợp trình bày trên một máy; nhiều người dùng
  đồng thời và triển khai thật cần chuyển sang Supabase/Postgres như phần trên.
- Quên mật khẩu chưa gửi thư thật (không có máy chủ thư); trưởng phòng đặt lại mật
  khẩu tạm trong trang Quản lý người dùng.
- Chưa có: kéo thả thẻ việc (dùng nút chuyển trạng thái), xem thử như vai trò khác,
  thông báo thời gian thực (chuông cập nhật khi tải lại trang), rút bảng màu từ ảnh,
  tệp đính kèm cho việc/bài (chỉ có tải ảnh lên moodboard), lịch tuần cho nội dung,
  sửa gói việc mẫu trên giao diện (chỉ xem và áp dụng), trang sửa danh mục.
- Ảnh mẫu trong moodboard là hình minh họa tự vẽ, không phải ảnh dự án thật.
- Kiểm thử hiện có: kiểm thử đơn vị cho hàm thuần và kiểm thử thủ công bằng trình
  duyệt; chưa có kiểm thử RLS bằng pgTAP vì chưa chạy Supabase local.
