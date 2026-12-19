import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { dangNhap } from "@/lib/actions";
import { Flash } from "@/components/ui";
import type { SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DangNhapPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(user.must_change_password ? "/doi-mat-khau" : "/");
  const params = await searchParams;
  return (
    <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "min(420px, 100%)" }}>
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <h1 style={{ fontSize: 24, margin: "0 0 6px" }}>Quản lý phòng Marketing</h1>
          <p className="muted" style={{ margin: 0 }}>
            Dự án, công việc, nội dung, chiến dịch và sự kiện trong một nơi.
          </p>
        </div>
        <Flash searchParams={params} />
        <form action={dangNhap} className="card" style={{ padding: 24 }}>
          <h2 className="section-title">Đăng nhập</h2>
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
          <button type="submit" className="btn btn-primary" style={{ width: "100%" }}>
            Đăng nhập
          </button>
          <p className="small" style={{ textAlign: "center", marginBottom: 0 }}>
            <Link href="/quen-mat-khau">Quên mật khẩu?</Link>
          </p>
        </form>
        <div className="card" style={{ marginTop: 16 }}>
          <div className="small muted" style={{ fontWeight: 600, marginBottom: 6 }}>
            Tài khoản mẫu của bản minh họa
          </div>
          <p className="small" style={{ margin: 0 }}>
            Trưởng phòng: truongphong@phongmarketing.local
            <br />
            Các vị trí khác: digital@, noidung@, thietke@, dungphim@, tonghop@,
            sukien@phongmarketing.local
            <br />
            Mật khẩu chung: Marketing@2026
          </p>
        </div>
      </div>
    </main>
  );
}
