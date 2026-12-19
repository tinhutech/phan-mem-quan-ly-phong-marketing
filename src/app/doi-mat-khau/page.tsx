import { requireUser } from "@/lib/auth";
import { doiMatKhau } from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader } from "@/components/ui";
import type { SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DoiMatKhauPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser({ allowMustChangePassword: true });
  const params = await searchParams;
  return (
    <Shell user={user} active="/doi-mat-khau">
      <PageHeader
        title="Đổi mật khẩu"
        subtitle={user.must_change_password
          ? "Bạn đang dùng mật khẩu tạm. Hãy đổi mật khẩu trước khi vào hệ thống."
          : "Mật khẩu mới cần tối thiểu 10 ký tự."}
      />
      <Flash searchParams={params} />
      <form action={doiMatKhau} className="card" style={{ maxWidth: 480, padding: 24 }}>
        <div className="field">
          <label className="label" htmlFor="matKhauHienTai">Mật khẩu hiện tại</label>
          <input id="matKhauHienTai" name="matKhauHienTai" type="password" required className="input" autoComplete="current-password" />
        </div>
        <div className="field">
          <label className="label" htmlFor="matKhauMoi">Mật khẩu mới</label>
          <input id="matKhauMoi" name="matKhauMoi" type="password" required minLength={10} className="input" autoComplete="new-password" />
        </div>
        <div className="field">
          <label className="label" htmlFor="nhapLai">Nhập lại mật khẩu mới</label>
          <input id="nhapLai" name="nhapLai" type="password" required minLength={10} className="input" autoComplete="new-password" />
        </div>
        <button type="submit" className="btn btn-primary">Đổi mật khẩu</button>
      </form>
    </Shell>
  );
}
