import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { one, catalogLabel } from "@/lib/db";
import { PROPOSAL_STATUS_LABELS, formatMoneyFull, formatDate } from "@/lib/domain";
import Shell from "@/components/Shell";
import { projectName, userName } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function InToTrinhPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const item = one<{
    ref_no: string; title: string; project_id: string | null; kind_code: string;
    summary: string; body: string; amount: number; status: string;
    author_id: string; created_at: string; decision_note: string;
  }>("SELECT * FROM proposals WHERE id = ?", id);
  if (!item) notFound();

  return (
    <Shell user={user} active="/to-trinh">
      <div className="no-print" style={{ marginBottom: 16, display: "flex", gap: 8 }}>
        <Link className="btn" href={`/to-trinh/${id}`}>Về chi tiết tờ trình</Link>
        <span className="muted" style={{ alignSelf: "center" }}>
          Dùng chức năng in của trình duyệt (Ctrl P) để in hoặc lưu PDF. Thanh bên và nút bấm sẽ tự ẩn khi in.
        </span>
      </div>
      <article
        className="card"
        style={{ maxWidth: 820, margin: "0 auto", padding: 40, lineHeight: 1.7 }}
      >
        <p style={{ textAlign: "center", margin: 0, fontWeight: 600 }}>
          PHÒNG MARKETING
        </p>
        <h1 style={{ textAlign: "center", fontSize: 22, margin: "18px 0 6px" }}>
          TỜ TRÌNH
        </h1>
        <p style={{ textAlign: "center", marginTop: 0 }} className="muted">
          Số hiệu {item.ref_no} · Ngày {formatDate(item.created_at)}
        </p>
        <table>
          <tbody>
            <tr><td className="muted" style={{ width: 220 }}>Tiêu đề</td><td><strong>{item.title}</strong></td></tr>
            <tr><td className="muted">Loại tờ trình</td><td>{catalogLabel("proposal_kind", item.kind_code)}</td></tr>
            <tr><td className="muted">Dự án</td><td>{projectName(item.project_id)}</td></tr>
            <tr><td className="muted">Số tiền đề xuất</td><td>{formatMoneyFull(item.amount)}</td></tr>
            <tr><td className="muted">Người soạn</td><td>{userName(item.author_id)}</td></tr>
            <tr><td className="muted">Trạng thái</td><td>{PROPOSAL_STATUS_LABELS[item.status] ?? item.status}</td></tr>
          </tbody>
        </table>
        <h2 className="section-title" style={{ marginTop: 24 }}>Tóm tắt</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{item.summary || "—"}</p>
        <h2 className="section-title">Nội dung</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{item.body || "—"}</p>
        {item.decision_note ? (
          <>
            <h2 className="section-title">Ghi chú kết quả</h2>
            <p style={{ whiteSpace: "pre-wrap" }}>{item.decision_note}</p>
          </>
        ) : null}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 48 }}>
          <div style={{ textAlign: "center" }}>
            <p><strong>Người soạn</strong></p>
            <p style={{ marginTop: 64 }}>{userName(item.author_id)}</p>
          </div>
          <div style={{ textAlign: "center" }}>
            <p><strong>Trưởng phòng</strong></p>
            <p style={{ marginTop: 64 }}>(Ký, ghi rõ họ tên)</p>
          </div>
        </div>
      </article>
    </Shell>
  );
}
