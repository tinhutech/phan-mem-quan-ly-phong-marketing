import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, campaignMetrics, type CampaignTotals } from "@/lib/domain";
import {
  reportByProject, reportByChannel, reportByDay, reportTotals,
  reportBudget, reportExpenses, type ReportRow,
} from "@/lib/report";
import { projectName } from "@/lib/queries";

export const dynamic = "force-dynamic";

const HEADERS = [
  "Chi tiêu (đồng)", "Hiển thị", "Nhấp", "Khách để lại thông tin",
  "Khách đến xem", "Giao dịch", "Chi phí mỗi khách (đồng)",
  "Chi phí mỗi lượt đến xem (đồng)", "Chi phí mỗi giao dịch (đồng)",
  "Tỉ lệ khách sang đến xem", "Tỉ lệ đến xem sang giao dịch",
];

// Chữ do người dùng nhập bắt đầu bằng = + - @ có thể bị Excel hiểu là công thức.
function safeText(v: string): string {
  return /^[=+\-@]/.test(v) ? `'${v}` : v;
}

function addReportSheet(
  wb: ExcelJS.Workbook,
  name: string,
  firstColumn: string,
  rows: ReportRow[],
  intro?: string[],
) {
  const ws = wb.addWorksheet(name);
  let rowIndex = 1;
  if (intro) {
    for (const line of intro) {
      ws.getCell(rowIndex, 1).value = line;
      ws.getCell(rowIndex, 1).font = { bold: rowIndex === 1, size: rowIndex === 1 ? 14 : 11 };
      rowIndex++;
    }
    rowIndex++;
  }
  const headerRow = ws.getRow(rowIndex);
  headerRow.values = [firstColumn, ...HEADERS];
  headerRow.font = { bold: true };
  headerRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE1F3F1" } };
  });
  ws.views = [{ state: "frozen", ySplit: rowIndex }];
  rowIndex++;
  const writeRow = (label: string, t: CampaignTotals, bold = false) => {
    const m = campaignMetrics(t);
    const row = ws.getRow(rowIndex++);
    row.values = [
      safeText(label), t.spend, t.impressions, t.clicks, t.leads, t.visits, t.deals,
      m.costPerLead === null ? "—" : Math.round(m.costPerLead),
      m.costPerVisit === null ? "—" : Math.round(m.costPerVisit),
      m.costPerDeal === null ? "—" : Math.round(m.costPerDeal),
      m.visitRate === null ? "—" : m.visitRate,
      m.dealRate === null ? "—" : m.dealRate,
    ];
    if (bold) row.font = { bold: true };
    for (let c = 2; c <= 9; c++) row.getCell(c).numFmt = "#,##0";
    for (let c = 10; c <= 11; c++) {
      if (typeof row.getCell(c).value === "number") row.getCell(c).numFmt = "0.0%";
    }
  };
  for (const r of rows) writeRow(r.label, r);
  writeRow("Tổng", reportTotals(rows), true);
  ws.getColumn(1).width = 42;
  for (let c = 2; c <= 12; c++) ws.getColumn(c).width = 20;
  return ws;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Chưa đăng nhập.", { status: 401 });
  if (user.must_change_password) return new Response("Hãy đổi mật khẩu tạm trước.", { status: 403 });
  if (user.role !== "truongphong" && user.role !== "tonghop")
    return new Response("Báo cáo kỳ chỉ trưởng phòng và vị trí tổng hợp xem được.", { status: 403 });
  const url = new URL(request.url);
  const from = url.searchParams.get("tuNgay") ?? "";
  const to = url.searchParams.get("denNgay") ?? "";
  const projectId = url.searchParams.get("duAn") ?? "";
  const realDate = (v: string) => {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return dt.getUTCFullYear() === +m[1] && dt.getUTCMonth() === +m[2] - 1 && dt.getUTCDate() === +m[3];
  };
  if (!realDate(from) || !realDate(to) || from > to) {
    return new Response("Kỳ báo cáo không hợp lệ.", { status: 400 });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "Phần mềm quản lý phòng Marketing";
  addReportSheet(wb, "Theo dự án", "Dự án", reportByProject(from, to, projectId), [
    "Báo cáo kỳ phòng Marketing",
    `Kỳ: ${formatDate(from)} đến ${formatDate(to)}`,
    `Dự án: ${projectId ? projectName(projectId) : "Tất cả dự án"}`,
    `Người xuất: ${user.full_name}`,
  ]);
  addReportSheet(wb, "Theo kênh", "Kênh", reportByChannel(from, to, projectId));
  addReportSheet(
    wb, "Theo ngày", "Ngày",
    reportByDay(from, to, projectId).map((r) => ({ ...r, label: formatDate(r.label) })),
  );

  const budgetSheet = wb.addWorksheet("Ngân sách");
  budgetSheet.getRow(1).values = ["Nhóm ngân sách", "Kế hoạch (đồng)", "Đã chi (đồng)", "Còn lại (đồng)"];
  budgetSheet.getRow(1).font = { bold: true };
  budgetSheet.views = [{ state: "frozen", ySplit: 1 }];
  reportBudget(projectId).forEach((b, i) => {
    const row = budgetSheet.getRow(i + 2);
    row.values = [b.label, b.planned, b.spent, b.remaining];
    for (let c = 2; c <= 4; c++) row.getCell(c).numFmt = "#,##0";
  });
  budgetSheet.getColumn(1).width = 36;
  for (let c = 2; c <= 4; c++) budgetSheet.getColumn(c).width = 22;

  const expenseSheet = wb.addWorksheet("Chi phí");
  expenseSheet.getRow(1).values = ["Ngày chi", "Dự án", "Nhóm", "Mô tả", "Số tiền (đồng)"];
  expenseSheet.getRow(1).font = { bold: true };
  expenseSheet.views = [{ state: "frozen", ySplit: 1 }];
  reportExpenses(from, to, projectId).forEach((e, i) => {
    const row = expenseSheet.getRow(i + 2);
    row.values = [formatDate(e.spent_on), safeText(e.project_name), e.grpLabel, safeText(e.description), e.amount];
    row.getCell(5).numFmt = "#,##0";
  });
  expenseSheet.getColumn(1).width = 14;
  expenseSheet.getColumn(2).width = 34;
  expenseSheet.getColumn(3).width = 24;
  expenseSheet.getColumn(4).width = 52;
  expenseSheet.getColumn(5).width = 20;

  const buffer = await wb.xlsx.writeBuffer();
  const fileName = `bao-cao-${from.replaceAll("-", "")}-${to.replaceAll("-", "")}.xlsx`;
  return new Response(Buffer.from(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
