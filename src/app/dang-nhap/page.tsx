import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { dangNhap } from "@/lib/actions";
import { Flash } from "@/components/ui";
import type { SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

const FEATURES = [
  "Dự án, ngân sách và bộ công cụ bán hàng",
  "Công việc theo vị trí, trưởng phòng duyệt",
  "Lịch nội dung kèm soát quy định 5 mục",
  "Chiến dịch, sự kiện, tờ trình và báo cáo kỳ",
];

export default async function DangNhapPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(user.must_change_password ? "/doi-mat-khau" : "/");
  const params = await searchParams;
  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <section className="auth-brand">
          <div className="brand" style={{ padding: 0 }}>
            <div className="brand-mark" aria-hidden="true">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 11l14-6v14L3 13zM7 13v6a2 2 0 0 0 4 0v-5" />
              </svg>
            </div>
            <div className="brand-name">Phòng Marketing</div>
          </div>
          <div>
            <h1>Quản lý phòng Marketing</h1>
            <p style={{ marginTop: 8 }}>
              Dự án, công việc, nội dung, chiến dịch và sự kiện trong một nơi.
            </p>
          </div>
          <ul className="auth-features">
            {FEATURES.map((f) => (
              <li key={f}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
                {f}
              </li>
            ))}
          </ul>
        </section>
        <section className="auth-form">
          <h2>Đăng nhập</h2>
          <p className="muted" style={{ margin: "0 0 18px" }}>
            Dùng tài khoản do trưởng phòng cấp.
          </p>
          <Flash searchParams={params} />
          <form action={dangNhap}>
            <div className="field">
              <label className="label" htmlFor="email">Thư điện tử</label>
              <input id="email" name="email" type="email" required className="input"
                placeholder="truongphong@phongmarketing.local" autoComplete="username" />
            </div>
            <div className="field">
              <label className="label" htmlFor="matKhau">Mật khẩu</label>
              <input id="matKhau" name="matKhau" type="password" required className="input"
                autoComplete="current-password" />
            </div>
            <button type="submit" className="btn btn-primary"
              style={{ width: "100%", padding: "10px 14px", marginTop: 4 }}>
              Đăng nhập
            </button>
            <p className="small" style={{ textAlign: "center", margin: "14px 0 0" }}>
              <Link href="/quen-mat-khau">Quên mật khẩu?</Link>
            </p>
          </form>
          <div className="auth-demo">
            <div style={{ fontWeight: 600, marginBottom: 5 }}>Tài khoản mẫu của bản minh họa</div>
            <p style={{ margin: 0 }} className="muted">
              Trưởng phòng: truongphong@phongmarketing.local
              <br />
              Vị trí khác: digital@, noidung@, thietke@, dungphim@, tonghop@,
              sukien@phongmarketing.local
              <br />
              Mật khẩu chung: Marketing@2026
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
