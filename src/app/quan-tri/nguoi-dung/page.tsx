import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { ROLE_LABELS, formatDate } from "@/lib/domain";
import {
  themNguoiDung, doiVaiTro, khoaMoNguoiDung, datLaiMatKhauTam,
} from "@/lib/actions";
import Shell from "@/components/Shell";
import { Flash, PageHeader, Badge, Ve } from "@/components/ui";
import type { SearchParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function NguoiDungPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  if (user.role !== "truongphong") redirect("/?loi=" + encodeURIComponent("Chỉ trưởng phòng mới vào được trang quản lý người dùng."));
  const params = await searchParams;
  const users = all<{
    id: string; full_name: string; email: string; role: string; phone: string;
    is_active: number; must_change_password: number; created_at: string;
  }>(
    "SELECT id, full_name, email, role, phone, is_active, must_change_password, created_at FROM users ORDER BY role, full_name",
  );
  const back = "/quan-tri/nguoi-dung";

  return (
    <Shell user={user} active="/quan-tri/nguoi-dung">
      <PageHeader
        title="Quản lý người dùng"
        subtitle="Chỉ trưởng phòng tạo tài khoản, gán vai trò và khóa tài khoản."
      >
        <details className="create-box">
          <summary className="btn btn-primary">Thêm người dùng</summary>
          <form action={themNguoiDung} className="card" style={{ marginTop: 12, width: 460, maxWidth: "92vw" }}>
            <Ve path={back} />
            <div className="field">
              <label className="label" htmlFor="hoTen">Họ tên</label>
              <input id="hoTen" name="hoTen" required className="input" />
            </div>
            <div className="field">
              <label className="label" htmlFor="email">Thư điện tử đăng nhập</label>
              <input id="email" name="email" type="email" required className="input" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="field">
                <label className="label" htmlFor="vaiTro">Vai trò</label>
                <select id="vaiTro" name="vaiTro" className="input" defaultValue="noidung">
                  {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="dienThoai">Điện thoại</label>
                <input id="dienThoai" name="dienThoai" className="input" />
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="matKhauTam">Mật khẩu tạm (tối thiểu 10 ký tự)</label>
              <input id="matKhauTam" name="matKhauTam" className="input" defaultValue="MatKhauTam@2026" />
              <p className="small muted">Người dùng bắt buộc đổi mật khẩu ở lần đăng nhập đầu.</p>
            </div>
            <button type="submit" className="btn btn-primary">Tạo tài khoản</button>
          </form>
        </details>
      </PageHeader>
      <Flash searchParams={params} />

      <section className="card" style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>Họ tên</th><th>Thư điện tử</th><th>Vai trò</th><th>Trạng thái</th>
              <th>Ngày tạo</th><th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.full_name}</strong>
                  {u.id === user.id ? <div className="small muted">Tài khoản của bạn</div> : null}
                  {u.phone ? <div className="small muted">{u.phone}</div> : null}
                </td>
                <td>{u.email}</td>
                <td>
                  <form action={doiVaiTro} style={{ display: "flex", gap: 6 }}>
                    <Ve path={back} />
                    <input type="hidden" name="nguoiDungId" value={u.id} />
                    <select name="vaiTro" className="input" defaultValue={u.role}
                      style={{ width: 190 }} aria-label={`Vai trò của ${u.full_name}`}>
                      {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <button type="submit" className="btn btn-sm">Đổi vai trò</button>
                  </form>
                </td>
                <td>
                  {u.is_active ? <Badge tone="ok">Đang hoạt động</Badge> : <Badge tone="danger">Đã khóa</Badge>}
                  {u.must_change_password ? <> <Badge tone="warn">Chưa đổi mật khẩu tạm</Badge></> : null}
                </td>
                <td>{formatDate(u.created_at)}</td>
                <td>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <form action={khoaMoNguoiDung}>
                      <Ve path={back} />
                      <input type="hidden" name="nguoiDungId" value={u.id} />
                      <button data-confirm={u.is_active ? "Khóa tài khoản này? Người dùng sẽ bị đăng xuất ngay." : undefined} type="submit" className={u.is_active ? "btn btn-sm btn-danger" : "btn btn-sm"}>
                        {u.is_active ? "Khóa tài khoản" : "Mở khóa"}
                      </button>
                    </form>
                    <form action={datLaiMatKhauTam}>
                      <Ve path={back} />
                      <input type="hidden" name="nguoiDungId" value={u.id} />
                      <button type="submit" className="btn btn-sm">Đặt lại mật khẩu tạm</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small muted">
          Hệ thống luôn giữ ít nhất một trưởng phòng đang hoạt động: không khóa hoặc hạ vai trò
          trưởng phòng cuối cùng. Khóa tài khoản sẽ thu hồi phiên đăng nhập hiện có.
        </p>
      </section>
    </Shell>
  );
}
