# Phần mềm quản lý phòng Marketing

Ứng dụng web nội bộ giúp một phòng marketing quản lý tập trung dự án, ngân sách,
công việc, lịch nội dung, chiến dịch quảng cáo, sự kiện, đối tác, tờ trình và báo
cáo kỳ, thay cho việc theo dõi rời rạc bằng bảng tính, tin nhắn và tệp đính kèm.

Bài toán đặt ra: phòng marketing thường cùng lúc phụ trách nhiều dự án, mỗi dự án
có ngân sách riêng theo nhóm chi, nhiều đầu việc giao cho các vai trò khác nhau
(Digital, Content, thiết kế, dựng phim…), bài đăng phải soát quy định và được
duyệt trước khi đăng, số liệu quảng cáo cập nhật theo ngày, còn tờ trình và báo
cáo kỳ cần tổng hợp nhanh, đúng số. Phần mềm gom các luồng này vào một hệ thống
có phân quyền theo vai trò, luồng duyệt rõ ràng, thông báo và nhật ký hoạt động
để truy vết.

Đây là chương trình phục vụ mục đích học tập. Tên dự án trong dữ liệu demo
lấy theo dự án thật của phòng để minh họa đúng nghiệp vụ; toàn bộ số liệu,
ngân sách, đối tác và tên người còn lại đều là dữ liệu minh họa, không phải
số liệu vận hành thật.

## Tài khoản demo

Sau khi cài đặt và chạy chương trình theo hướng dẫn bên dưới, đăng nhập tại
`http://localhost:3000` bằng một trong bảy tài khoản demo sau. Mật khẩu chung
cho cả bảy tài khoản là `Marketing@2026`.

| Vai trò | Thư điện tử đăng nhập | Mật khẩu |
|---|---|---|
| Trưởng phòng | truongphong@phongmarketing.local | Marketing@2026 |
| Digital marketing | digital@phongmarketing.local | Marketing@2026 |
| Content marketing | noidung@phongmarketing.local | Marketing@2026 |
| Thiết kế | thietke@phongmarketing.local | Marketing@2026 |
| Dựng phim | dungphim@phongmarketing.local | Marketing@2026 |
| Marketing tổng hợp | tonghop@phongmarketing.local | Marketing@2026 |
| Tổ chức sự kiện | sukien@phongmarketing.local | Marketing@2026 |

Dữ liệu demo dựng theo phòng Marketing thật: dự án chính Picity Sky Park
đang mở bán, Picity Central Park đang chuẩn bị và Picity SkyZen đang bán
tiếp, với công việc, bài đăng, chiến dịch, sự kiện và tờ trình của đủ bảy vị
trí. Tài khoản Digital marketing mang tên "Tôi" để người demo thấy ngay việc
của mình. Tài khoản trưởng phòng xem và duyệt được toàn bộ, phù hợp để demo
nhanh. Đăng
nhập bằng các vai trò còn lại để thấy phân quyền khác nhau. Đây là tài khoản
mẫu cho mục đích học tập, chỉ dùng trên máy cá nhân, không dùng mật khẩu này
cho bất kỳ hệ thống thật nào.

## Chức năng chính

### Dự án và ngân sách

- Danh sách và chi tiết dự án theo giai đoạn (chuẩn bị, mở bán, bàn giao, vận hành),
  trạng thái kế hoạch (đang soạn, chờ duyệt, đã duyệt).
- Ngân sách theo 5 nhóm chi: quảng cáo số, thương hiệu, sản xuất ảnh và phim,
  sự kiện, truyền thông báo chí.
- Ghi chi phí thực tế theo nhóm, so sánh kế hoạch – thực tế, cảnh báo khi chi
  vượt mức đã duyệt.
- Bộ công cụ bán hàng của dự án: danh mục hạng mục, tích chọn trạng thái sẵn sàng.

### Công việc và duyệt việc

- Bảng công việc theo trạng thái: đề xuất giao việc, mới giao, đang làm, chờ
  duyệt, hoàn thành; lọc theo dự án, người phụ trách, mức ưu tiên và hạn.
  Nhân viên mặc định thấy việc của mình, trưởng phòng thấy toàn phòng.
- Giao việc ngang cấp giữa các vị trí là đề xuất chờ trưởng phòng duyệt giao,
  duyệt xong việc mới có hiệu lực. Tự giao cho mình hoặc giao cho vị trí của
  mình thì có hiệu lực ngay. Nhận việc, chuyển trạng thái theo luồng, bình
  luận trao đổi ngay trong chi tiết việc.
- Trưởng phòng duyệt giao, duyệt hoàn thành, sửa và xóa việc; việc chưa đạt
  được trả lại kèm lý do.
- Gói việc mẫu: áp một bộ đầu việc có sẵn vào dự án để khỏi tạo tay từng việc.

### Lịch nội dung và soát quy định

- Lịch bài đăng theo kênh và ngày đăng dự kiến, trạng thái từ ý tưởng, đang làm,
  chờ duyệt đến đã đăng.
- Danh sách soát quy định 5 mục cho từng bài; chưa soát đủ thì chưa gửi duyệt được.
- Trưởng phòng duyệt bài; nhân bản bài cho kênh khác; tạo yêu cầu thiết kế hoặc
  dựng phim trực tiếp từ một bài đăng.

### Chiến dịch và số liệu CSV

- Quản lý chiến dịch quảng cáo theo dự án, trạng thái đang chạy, tạm dừng, đã kết thúc.
- Nhập số liệu theo ngày (chi tiêu, lượt hiển thị, lượt nhấp, khách tiềm năng…)
  bằng tay hoặc nhập hàng loạt từ tệp CSV.
- Tự tính các chỉ số tổng hợp như CPC, CTR, CPL và so sánh với ngân sách dự án.

### Sự kiện

- Kế hoạch sự kiện gắn với dự án, danh sách hạng mục chuẩn bị có tích hoàn thành,
  chi phí sự kiện và trạng thái tổ chức.

### Đối tác

- Danh bạ đối tác, đơn vị cung cấp; gán đối tác vào từng dự án, theo dõi trạng
  thái hợp tác.

### Tờ trình

- Nhân viên soạn tờ trình gửi trưởng phòng duyệt nội dung rồi trình lên cấp
  trên; trưởng phòng soạn thì trình thẳng. Người soạn rút lại được khi còn
  chờ trưởng phòng. Tờ trình đã trình hoặc đã duyệt là văn bản chốt, không
  sửa được. Ghi kết quả duyệt hoặc không duyệt kèm lý do.
- Sinh số hiệu tờ trình tự động, có trang in tờ trình theo mẫu.

### Moodboard (bảng cảm hứng)

- Tạo bảng cảm hứng cho dự án hoặc chiến dịch, thêm ảnh tải lên, liên kết tham
  khảo và ghi chú màu sắc, phong cách; lưu trữ bảng đã dùng xong.

### Báo cáo kỳ và xuất Excel

- Báo cáo tổng hợp theo kỳ: tiến độ việc, bài đăng, chi tiêu chiến dịch và ngân
  sách dự án. Chỉ trưởng phòng và vị trí tổng hợp xem được.
- Xuất báo cáo ra tệp Excel để gửi hoặc lưu trữ.

### Thông báo, nhật ký và tìm kiếm

- Chuông thông báo khi được giao việc, bài chờ duyệt, tờ trình có kết quả…;
  đánh dấu đã đọc từng mục hoặc tất cả.
- Nhật ký hoạt động ghi lại các thao tác quan trọng, chỉ trưởng phòng xem được.
- Tìm kiếm nhanh toàn hệ thống bằng phím tắt Ctrl K (dự án, việc, bài, chiến
  dịch, đối tác…).

Ngoài ra còn có quản trị người dùng (tạo tài khoản, đổi vai trò, khóa hoặc mở
khóa, đặt lại mật khẩu tạm) và đổi mật khẩu cá nhân.

## Vai trò và phân quyền

Hệ thống có 7 vai trò. Quyền được kiểm tra ở phía máy chủ cho mọi thao tác ghi,
không chỉ ẩn nút trên giao diện. Bảng dưới đây tóm tắt ma trận quyền:

| Quyền | Trưởng phòng | Digital | Content | Thiết kế | Dựng phim | Tổng hợp | Sự kiện |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Quản trị người dùng, xem nhật ký | ✓ | | | | | | |
| Tạo dự án, sửa ngân sách | ✓ | | | | | ✓ | |
| Ghi chi phí sự kiện | ✓ | | | | | ✓ | ✓ |
| Quản lý bộ công cụ dự án | ✓ | | | | | ✓ | |
| Tạo việc | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Xem báo cáo kỳ | ✓ | | | | | ✓ | |
| Duyệt việc, duyệt bài | ✓ | | | | | | |
| Tạo việc từ gói việc mẫu | ✓ | | | | | ✓ | |
| Sửa gói việc mẫu | ✓ | | | | | | |
| Tạo chiến dịch | ✓ | ✓ | | | | | |
| Nhập số liệu chiến dịch | ✓ | ✓ | | | | ✓ | |
| Quản lý sự kiện | ✓ | | | | | | ✓ |
| Quản lý đối tác | ✓ | ✓ | ✓ | | | ✓ | ✓ |
| Ghi kết quả tờ trình | ✓ | | | | | | |

## Ảnh chụp màn hình

Các ảnh dưới đây là ảnh chụp thật từ chương trình đang chạy với dữ liệu mẫu minh họa.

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

## Kiến trúc và kỹ thuật

Chương trình gồm hai phần, cần phân biệt rõ trước khi chạy:

1. **Bản minh họa chạy ngay trên máy cá nhân** — phần chạy được để xem, dùng thử
   và trình bày. Không cần Docker, không cần dịch vụ đám mây.
2. **Đường triển khai Supabase/Postgres** — bộ migration SQL trong thư mục
   `supabase/` viết sẵn cho triển khai thật nhiều người dùng (xem mục
   [Phần Supabase](#phần-supabase-khi-có-docker)).

Kỹ thuật chính của bản minh họa:

- **Next.js 15** (App Router) với **TypeScript**, giao diện **Tailwind CSS 4**,
  React 19. Các trang dùng đường dẫn tiếng Việt (`/du-an`, `/viec`, `/noi-dung`…).
- **SQLite** qua thư viện better-sqlite3, dữ liệu lưu trong một tệp
  `data/phong-marketing.db` tự tạo ở lần chạy đầu kèm dữ liệu mẫu.
- **Phân quyền phía máy chủ**: mọi thao tác ghi đi qua server action và kiểm tra
  vai trò theo ma trận quyền trước khi ghi dữ liệu.
- **Mật khẩu** băm bằng thuật toán scrypt của Node.js; **phiên đăng nhập** lưu
  trong cookie `httpOnly`, không để mã JavaScript phía trình duyệt đọc được.
- Hàm nghiệp vụ thuần (tiền tệ, ngày tháng, chỉ số chiến dịch, đọc CSV, ma trận
  quyền, luồng trạng thái) tách riêng trong `src/lib/domain.ts` để kiểm thử độc lập.
- Xuất Excel bằng thư viện ExcelJS; kiểm thử đơn vị bằng Vitest.

Đường triển khai thật dùng **Supabase** (Postgres, Auth, Storage) với chính sách
bảo mật theo hàng (RLS) cho từng bảng theo đúng ma trận quyền, trigger giữ luồng
trạng thái và hàm nghiệp vụ trong cơ sở dữ liệu. Khi chuyển sang Supabase, lớp
truy cập dữ liệu trong `src/lib/db.ts` được thay bằng máy khách Supabase, giao
diện và các hàm thuần giữ nguyên.

## Cấu trúc thư mục

```text
src/
  app/                  Các trang theo đường dẫn tiếng Việt
    dang-nhap/ quen-mat-khau/ doi-mat-khau/
    du-an/ viec/ noi-dung/ chien-dich/ su-kien/ doi-tac/
    to-trinh/ moodboard/ bao-cao/ thong-bao/
    quan-tri/           nguoi-dung, goi-viec, nhat-ky
    api/                tim-kiem, bao-cao/excel, tai-len (ảnh tải lên)
  components/           Thanh bên, ô tìm kiếm Ctrl K, thành phần giao diện chung,
                        nhập CSV chiến dịch, ô nhập tiền hiện số đã hiểu,
                        lớp tương tác PC (giữ vị trí cuộn, khóa bấm đúp,
                        xác nhận khi xóa)
  lib/
    domain.ts           Hàm thuần: tiền, ngày, chỉ số, CSV, ma trận quyền,
                        luồng trạng thái
    db.ts               SQLite: tạo bảng, dữ liệu mẫu, truy vấn phụ trợ
    auth.ts             Phiên đăng nhập bằng cookie httpOnly, băm mật khẩu scrypt
    actions.ts          Mọi thao tác ghi, kiểm tra quyền ở phía máy chủ
    queries.ts          Truy vấn đọc cho các trang
    report.ts           Số liệu báo cáo kỳ dùng chung cho trang và tệp Excel
tests/domain.test.ts    Kiểm thử đơn vị cho src/lib/domain.ts
scripts/                Đặt lại dữ liệu, chụp màn hình, kiểm thử trình duyệt
screenshots/            Ảnh chụp màn hình thật của chương trình
public/mau/             Ảnh minh họa mẫu cho moodboard
supabase/
  migrations/           SQL Postgres: bảng, RLS, trigger, hàm, view
  seed.sql              Danh mục và gói việc mẫu
data/                   Cơ sở dữ liệu SQLite và ảnh tải lên (tự tạo khi chạy)
```

## Yêu cầu cài đặt

- Chỉ cần cài **Node.js bản LTS** (20 trở lên, đã kiểm thử trên Node 24).
  Tải tại https://nodejs.org, cài xong khởi động lại máy một lần cho chắc.
- Không cần cài thêm gì khác: lệnh `npm` đi kèm Node dùng được ngay. Ai quen
  pnpm 10 thì dùng pnpm thay npm ở mọi lệnh bên dưới, kết quả như nhau.
- Hệ điều hành: Windows, macOS hoặc Linux đều chạy được.
- **Không cần Docker, không cần Supabase** cho bản chạy local. Cơ sở dữ liệu
  là một tệp SQLite tự tạo trên máy (xem mục hướng dẫn bên dưới). Docker chỉ
  cần khi chạy phần Supabase cho triển khai thật.

## Hướng dẫn cài đặt và chạy

### Windows (cách dễ nhất, không cần biết kỹ thuật)

1. Giải nén chương trình vào thư mục ngắn, không dấu, ví dụ
   `C:\demo\phan-mem-marketing`. Tránh để trong OneDrive.
2. Nhấp đúp file **`Chay-phan-mem.bat`** trong thư mục chương trình. File tự
   kiểm tra: máy chưa có Node.js thì tự cài, chưa có thư viện thì tự tải,
   xong tự mở trình duyệt vào phần mềm. Lần đầu chờ vài phút, các lần sau mở
   gần như ngay. Giữ cửa sổ đen mở trong lúc dùng, đóng cửa sổ là tắt phần
   mềm.

Cách thủ công bằng lệnh, nếu muốn tự chạy từng bước:

1. Mở thư mục chương trình, bấm vào thanh địa chỉ của cửa sổ thư mục, gõ
   `cmd` rồi Enter để mở Command Prompt ngay tại thư mục.
2. Gõ lần lượt ba lệnh sau, mỗi lệnh chờ chạy xong mới gõ lệnh tiếp. Lệnh đầu
   tải thư viện, cần mạng, khoảng 1 đến 3 phút:

```bat
npm install
npm run build
npm start
```

3. Mở trình duyệt vào **http://localhost:3000** và đăng nhập bằng tài khoản
   demo ở đầu tài liệu. Giữ cửa sổ Command Prompt mở trong lúc dùng; đóng cửa
   sổ là tắt chương trình, dừng bằng Ctrl C.

### macOS / Linux

Mở Terminal tại thư mục chương trình, sau đó chạy:

```bash
pnpm install
pnpm dev
```

Sau khi máy chủ khởi động, mở trình duyệt vào **http://localhost:3000** và đăng
nhập bằng một tài khoản mẫu ở đầu tài liệu. Lần chạy đầu tiên chương trình tự
tạo cơ sở dữ liệu và dữ liệu mẫu (dự án mẫu, công việc, bài đăng, chiến dịch
với số liệu theo ngày, sự kiện, tờ trình, bảng cảm hứng…; ngày tháng tính tương
đối theo ngày chạy nên luôn có việc quá hạn, sắp đến hạn và sự kiện sắp tới để
xem).

Về cơ sở dữ liệu SQL: bản chạy local dùng **SQLite**, toàn bộ dữ liệu nằm trong
một tệp `data/phong-marketing.db` tự tạo kèm dữ liệu mẫu ở lần chạy đầu. Không
phải cài máy chủ SQL, không phải tạo bảng tay, không cần tài khoản hay khóa kết
nối nào. Muốn dữ liệu sạch lại từ đầu thì dừng chương trình, xóa thư mục `data`
rồi chạy lại. **Supabase không cần cho bản local**; thư mục `supabase/` chỉ là
bộ SQL viết sẵn cho đường triển khai thật nhiều người dùng.

Dừng chương trình bằng tổ hợp phím Ctrl C trong cửa sổ dòng lệnh.

### Chạy bản chính thức

Bản chính thức chạy nhanh hơn bản phát triển, phù hợp khi trình bày. Cách
Windows ở trên đã là bản chính thức (`npm run build` rồi `npm start`). Trên
macOS/Linux hoặc khi dùng pnpm:

```bash
pnpm build
pnpm start
```

Rồi mở http://localhost:3000 như trên.

## Tài khoản demo

Xem bảng bảy tài khoản demo và mật khẩu chung `Marketing@2026` ở mục
[Tài khoản demo](#tài-khoản-demo) đầu tài liệu này.

## Lệnh thường dùng

| Lệnh | Việc |
|---|---|
| `pnpm dev` | Chạy bản phát triển ở http://localhost:3000 |
| `pnpm build` rồi `pnpm start` | Chạy bản chính thức |
| `pnpm test` | Chạy bộ kiểm thử đơn vị (Vitest, 76 kiểm thử) |
| `pnpm lint` | Kiểm tra kiểu TypeScript (`tsc --noEmit`) |
| `pnpm reset` | Xóa dữ liệu local; lần chạy sau tự tạo lại dữ liệu mẫu |
| `pnpm screenshots` | Chụp lại ảnh màn hình vào `screenshots/` (chương trình phải đang chạy) |
| `node scripts/kiem-thu-thu-cong.mjs` | Kiểm thử bằng trình duyệt thật (9 mục) |

## Kiểm thử

- **Kiểm thử đơn vị**: `pnpm test` chạy 76 kiểm thử Vitest cho các hàm thuần
  trong `src/lib/domain.ts` (định dạng và đọc tiền, ngày tháng, chỉ số chiến
  dịch, phân tích CSV, ma trận quyền, luồng trạng thái việc/bài/tờ trình).
- **Kiểm tra kiểu**: `pnpm lint` chạy TypeScript ở chế độ chỉ kiểm tra, không
  sinh tệp.
- **Bản dựng**: `pnpm build` dựng toàn bộ 29 route; dựng thành công nghĩa là
  mọi trang và API đều biên dịch được.
- **Kiểm thử trình duyệt**: khi chương trình đang chạy, lệnh
  `node scripts/kiem-thu-thu-cong.mjs` lái trình duyệt thật qua 9 mục kiểm tra,
  gồm đăng nhập sai bị từ chối, vai trò không đủ quyền bị chặn ở phía máy chủ,
  xuất Excel và các luồng chính.

## Đặt lại dữ liệu mẫu

Dừng chương trình (Ctrl C), chạy `pnpm reset`, rồi `pnpm dev`. Toàn bộ dữ liệu
đã nhập sẽ bị xóa và dữ liệu mẫu được tạo lại từ đầu. Chỉ chạy lệnh này khi
chắc chắn không cần giữ dữ liệu hiện tại.

## Phần Supabase (khi có Docker)

Thư mục `supabase/` chứa đường triển khai thật: migration SQL gồm kiểu liệt kê,
23 bảng, chính sách RLS cho từng bảng theo ma trận quyền, trigger giữ luồng
trạng thái việc/bài/tờ trình, kiểm tra số liệu chiến dịch theo lũy kế, sinh số
hiệu tờ trình, hàm áp gói việc mẫu, hàm thông báo, view tổng hợp chiến dịch và
ngân sách dự án, hàm báo cáo kỳ; kèm `seed.sql` gồm danh mục và gói việc mẫu.

Khi máy có Docker và Supabase CLI, chạy:

```bash
supabase start        # bật Postgres, Auth, Storage, Studio, hộp thư thử
supabase db reset     # chạy toàn bộ migration và seed.sql
```

Nói thật về trạng thái: phần SQL này **chưa được chạy trên Supabase local trong
quá trình làm chương trình** (máy làm việc không có Docker); mã giao diện hiện
đọc/ghi SQLite. Trước khi triển khai thật cần chạy `supabase db reset`, kiểm tra
lại RLS và trigger, rồi thay lớp truy cập dữ liệu như đã nêu ở mục kiến trúc.

## Cập nhật 21/12/2026

Rà soát toàn bộ mã nguồn và chạy thực tế như người dùng thật ở cả 7 vai trò,
sau đó sửa và tối ưu giao diện cho máy tính. Không thay đổi chức năng hay
nghiệp vụ.

Sửa lỗi nghiệp vụ và độ bền:

- Ô nhập tiền đọc được cách viết tắt `500k`, `5tr`, `1,5 tỷ` bên cạnh
  `50 triệu` và số thuần; nhập không đọc được thì báo lỗi rõ thay vì lưu 0.
- Mã dự án, sự kiện, đối tác không tồn tại khi gửi biểu mẫu được báo
  "không tìm thấy" thay vì lỗi máy chủ.
- Đổi trạng thái sự kiện giữ nguyên ghi chú và số khách thực tế đã ghi; sự
  kiện đã xong hoặc đã hủy không chuyển ngược lại được.
- Nhập CSV số liệu chiến dịch đọc được cả tệp phân cách bằng dấu chấm phẩy
  (định dạng Excel tiếng Việt) lẫn dấu phẩy.

Tối ưu thao tác trên PC:

- Thao tác nhỏ như tích soát quy định, tích bộ công cụ, lưu ngân sách giữ
  nguyên vị trí cuộn, không nhảy về đầu trang.
- Ô nhập tiền hiện ngay số đã hiểu bên dưới ô, rời ô tự ngăn nghìn.
- Nút gửi chuyển trạng thái "Đang xử lý…" và khóa bấm đúp; xóa việc, xóa chi
  phí, gỡ đối tác, khóa tài khoản đều hỏi xác nhận trước.
- Thông báo kết quả dính dưới thanh trên cùng khi cuộn nên luôn nhìn thấy.
- Menu trái gọn lại: Gói việc mẫu vào nhóm Công việc, bỏ mục Thông báo trùng
  với chuông trên thanh trên cùng.
- Mở biểu mẫu tạo mới tự đưa con trỏ vào ô đầu tiên.
- Tinh chỉnh giao diện theo hướng phần mềm nội bộ dùng hằng ngày: nền giấy ấm,
  phẳng, bỏ hiệu ứng chuyển màu và bóng mềm, bo góc nhỏ lại, nhãn trạng thái
  vuông vức, tiêu đề mục in hoa nhỏ kèm đường kẻ, bảng bỏ sọc xen kẽ.

Chuẩn hóa luồng nghiệp vụ thống nhất toàn hệ thống theo nguyên tắc: tự làm
việc của mình không cần xin phép; động vào người khác, động vào tiền hoặc đưa
ra bên ngoài thì qua trưởng phòng. Giao việc và giao bài ngang cấp là đề xuất
chờ trưởng phòng duyệt giao; trang Công việc mặc định việc của tôi theo vị
trí; tờ trình trưởng phòng soạn thì trình thẳng lên cấp trên, đã duyệt không
sửa được, người soạn rút lại được khi còn chờ; bỏ quyền chuyển trạng thái của
người tạo việc, trưởng phòng sửa được việc; báo cáo kỳ giới hạn trưởng phòng
và tổng hợp; nhân bản bài thì người nhân bản là người làm bài mới.

Kiểm thử đơn vị 76/76, bản dựng sạch, các điểm trên đã kiểm chứng bằng chạy
thật trên trình duyệt.

## Hạn chế đã biết

- Bản minh họa dùng SQLite một tệp, phù hợp chạy trên một máy cho mục đích học
  tập và trình bày; nhiều người dùng đồng thời và triển khai thật cần chuyển
  sang Supabase/Postgres.
- Quên mật khẩu chưa gửi thư thật vì không có máy chủ thư; trưởng phòng đặt lại
  mật khẩu tạm trong trang Quản lý người dùng.
- Chưa có: kéo thả thẻ việc (dùng nút chuyển trạng thái), xem thử giao diện như
  vai trò khác, thông báo thời gian thực (chuông cập nhật khi tải lại trang),
  rút bảng màu tự động từ ảnh, tệp đính kèm cho việc/bài (chỉ tải ảnh lên
  moodboard), lịch tuần cho nội dung, sửa gói việc mẫu trên giao diện (chỉ xem
  và áp dụng), trang sửa danh mục.
- Ảnh mẫu trong moodboard là hình minh họa tự vẽ, không phải ảnh thật.
- Kiểm thử hiện có gồm kiểm thử đơn vị cho hàm thuần và kiểm thử trình duyệt;
  chưa có kiểm thử RLS bằng pgTAP vì chưa chạy Supabase local.

## Ghi chú sử dụng

Chương trình và dữ liệu mẫu trong kho mã này phục vụ mục đích học tập và tham
khảo cách tổ chức một ứng dụng quản lý nội bộ. Trước khi dùng cho công việc thật
cần đổi toàn bộ tài khoản, mật khẩu mẫu, chuyển cơ sở dữ liệu sang
Supabase/Postgres và rà soát lại phân quyền, sao lưu dữ liệu.
