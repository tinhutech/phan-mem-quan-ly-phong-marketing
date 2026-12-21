"use client";

import { useMemo, useState } from "react";
import { parseCampaignCsv, formatDate } from "@/lib/domain";
import { nhapCsvChienDich } from "@/lib/actions";

export default function CsvImport({
  campaignId,
  back,
}: {
  campaignId: string;
  back: string;
}) {
  const [text, setText] = useState("");
  const preview = useMemo(
    () => (text.trim() ? parseCampaignCsv(text) : { rows: [], errors: [] }),
    [text],
  );

  const [fileError, setFileError] = useState("");
  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 1_000_000) {
      setFileError("Tệp quá lớn (tối đa khoảng 1 MB). Hãy chia tệp nhỏ hơn.");
      return;
    }
    setFileError("");
    setText(await file.text());
  }

  return (
    <div>
      <p className="small muted">
        Cột mẫu: ngay,chi_tieu,hien_thi,nhap,khach,den_xem,giao_dich. Ngăn cách
        bằng dấu phẩy hoặc dấu chấm phẩy đều được. Ngày dạng yyyy-mm-dd hoặc
        dd/mm/yyyy, tiền tính bằng đồng. Dòng cùng ngày sẽ ghi đè số liệu cũ.
      </p>
      <div className="field">
        <label className="label" htmlFor="tepCsv">Chọn tệp CSV</label>
        <input
          id="tepCsv"
          type="file"
          accept=".csv,text/csv"
          className="input"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        {fileError ? <p className="small" style={{ color: "var(--danger)", margin: "6px 0 0" }}>{fileError}</p> : null}
      </div>
      <div className="field">
        <label className="label" htmlFor="noiDungCsvXemTruoc">Hoặc dán nội dung CSV</label>
        <textarea
          id="noiDungCsvXemTruoc"
          rows={6}
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"ngay,chi_tieu,hien_thi,nhap,khach,den_xem,giao_dich\n2026-12-18,8500000,58000,1040,42,13,1"}
        />
      </div>
      {text.trim() ? (
        <div style={{ marginBottom: 12 }}>
          <p>
            Xem trước: <strong>{preview.rows.length} dòng hợp lệ</strong>
            {preview.errors.length ? (
              <span style={{ color: "var(--danger)" }}>
                , {preview.errors.length} dòng lỗi sẽ bị bỏ qua
              </span>
            ) : null}
            .
          </p>
          {preview.errors.length ? (
            <ul style={{ color: "var(--danger)", marginTop: 0 }}>
              {preview.errors.map((e) => (
                <li key={e.line}>Dòng {e.line}: {e.message}</li>
              ))}
            </ul>
          ) : null}
          {preview.rows.length ? (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Ngày</th><th className="num">Chi tiêu</th><th className="num">Hiển thị</th>
                    <th className="num">Nhấp</th><th className="num">Khách</th>
                    <th className="num">Đến xem</th><th className="num">Giao dịch</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.slice(0, 10).map((r) => (
                    <tr key={r.day}>
                      <td>{formatDate(r.day)}</td>
                      <td className="num">{r.spend.toLocaleString("vi-VN")}</td>
                      <td className="num">{r.impressions.toLocaleString("vi-VN")}</td>
                      <td className="num">{r.clicks.toLocaleString("vi-VN")}</td>
                      <td className="num">{r.leads}</td>
                      <td className="num">{r.visits}</td>
                      <td className="num">{r.deals}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {preview.rows.length > 10 ? (
                <p className="small muted">Chỉ hiện 10 dòng đầu trong xem trước.</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      <form action={nhapCsvChienDich}>
        <input type="hidden" name="_ve" value={back} />
        <input type="hidden" name="chienDichId" value={campaignId} />
        <input type="hidden" name="noiDungCsv" value={text} />
        <button type="submit" className="btn btn-primary" disabled={preview.rows.length === 0}>
          Nhập các dòng hợp lệ
        </button>
      </form>
    </div>
  );
}
