import Link from "next/link";
import { quenMatKhau } from "@/lib/actions";
import { Flash } from "@/components/ui";
import type { SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function QuenMatKhauPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  return (
    <main className="auth-wrap">
      <div className="auth-single">
        <Flash searchParams={params} />
        <form action={quenMatKhau} className="card" style={{ padding: 30 }}>
          <h1 className="page-title" style={{ fontSize: 20 }}>Quên mật khẩu</h1>
          <p className="muted">
            Nhập thư điện tử của tài khoản. Hệ thống sẽ gửi liên kết đặt lại
            mật khẩu (liên kết hết hạn sau một giờ).
          </p>
          <div className="field">
            <label className="label" htmlFor="email">Thư điện tử</label>
            <input id="email" name="email" type="email" required className="input"
              autoComplete="username" />
          </div>
          <button type="submit" className="btn btn-primary"
            style={{ width: "100%", padding: "10px 14px" }}>
            Gửi liên kết đặt lại mật khẩu
          </button>
          <p className="small" style={{ textAlign: "center", marginBottom: 0 }}>
            <Link href="/dang-nhap">Quay lại đăng nhập</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
