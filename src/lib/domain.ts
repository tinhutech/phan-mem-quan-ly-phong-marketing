// Hàm thuần dùng chung cho giao diện, máy chủ và kiểm thử.
// Không truy cập cơ sở dữ liệu ở đây.

export const ROLES = [
  "truongphong",
  "digital",
  "noidung",
  "thietke",
  "dungphim",
  "tonghop",
  "sukien",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<string, string> = {
  truongphong: "Trưởng phòng",
  digital: "Digital marketing",
  noidung: "Content marketing",
  thietke: "Thiết kế",
  dungphim: "Dựng phim",
  tonghop: "Marketing tổng hợp",
  sukien: "Tổ chức sự kiện",
};

export const PHASE_LABELS: Record<string, string> = {
  chuanbi: "Chuẩn bị",
  mban: "Mở bán",
  bangiao: "Bàn giao",
  vanhanh: "Vận hành",
};
export const PLAN_LABELS: Record<string, string> = {
  soan: "Đang soạn kế hoạch",
  cho_duyet: "Chờ duyệt kế hoạch",
  da_duyet: "Đã duyệt kế hoạch",
};
export const BUDGET_GROUPS = ["qc", "th", "sx", "sk", "bc"] as const;
export const BUDGET_LABELS: Record<string, string> = {
  qc: "Quảng cáo số",
  th: "Thương hiệu",
  sx: "Sản xuất ảnh và phim",
  sk: "Sự kiện",
  bc: "Truyền thông báo chí",
};
export const TASK_STATUS_LABELS: Record<string, string> = {
  de_xuat: "Đề xuất giao việc",
  moi: "Mới giao",
  dang: "Đang làm",
  duyet: "Chờ duyệt",
  xong: "Hoàn thành",
  huy: "Đã từ chối",
};
export const CONTENT_STATUS_LABELS: Record<string, string> = {
  de_xuat: "Đề xuất giao bài",
  y: "Ý tưởng",
  lam: "Đang làm",
  duyet: "Chờ duyệt",
  dang: "Đã đăng",
  huy: "Đã từ chối",
};
export const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  chay: "Đang chạy",
  tam: "Tạm dừng",
  xong: "Đã kết thúc",
};
export const EVENT_STATUS_LABELS: Record<string, string> = {
  chuanbi: "Đang chuẩn bị",
  dien: "Đang diễn ra",
  xong: "Đã tổ chức",
  huy: "Đã hủy",
};
export const PROPOSAL_STATUS_LABELS: Record<string, string> = {
  soan: "Đang soạn",
  cho_truong_phong: "Chờ trưởng phòng",
  da_trinh: "Đã trình lên cấp trên",
  da_duyet: "Được duyệt",
  khong_duyet: "Không duyệt",
};
export const PARTNER_STATUS_LABELS: Record<string, string> = {
  dang: "Đang làm",
  cho: "Đang chờ",
  xong: "Đã xong",
};
export const PRIORITY_LABELS: Record<number, string> = {
  1: "Gấp",
  2: "Thường",
  3: "Thong thả",
};

// ---------- Ma trận quyền (spec mục 3) ----------
const PERMISSIONS: Record<string, string[]> = {
  quanTriNguoiDung: ["truongphong"],
  taoDuAn: ["truongphong", "tonghop"],
  nganSach: ["truongphong", "tonghop"],
  chiPhiSuKien: ["truongphong", "tonghop", "sukien"],
  boCongCu: ["truongphong", "tonghop"],
  taoViec: [...ROLES],
  duyetViec: ["truongphong"],
  taoTuGoiViec: ["truongphong", "tonghop"],
  suaGoiViec: ["truongphong"],
  duyetBai: ["truongphong"],
  taoChienDich: ["truongphong", "digital"],
  nhapSoLieu: ["truongphong", "digital", "tonghop"],
  suKien: ["truongphong", "sukien"],
  doiTac: ["truongphong", "digital", "noidung", "tonghop", "sukien"],
  toTrinhKetQua: ["truongphong"],
  nhatKy: ["truongphong"],
  danhMuc: ["truongphong"],
  baoCao: ["truongphong", "tonghop"],
};

export function can(role: string, action: string): boolean {
  const allowed = PERMISSIONS[action];
  if (!allowed) return false;
  return allowed.includes(role);
}

// ---------- Tiền ----------
function groupThousands(n: number): string {
  return Math.round(Math.abs(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatMoneyFull(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const sign = v < 0 ? "-" : "";
  return `${sign}${groupThousands(v)} đồng`;
}

function trimDecimal(x: number): string {
  const r = Math.round(x * 100) / 100;
  let s = r.toFixed(2).replace(".", ",");
  s = s.replace(/,?0+$/, "");
  return s === "" || s === "-" ? "0" : s;
}

export function formatMoney(v: number): string {
  if (!Number.isFinite(v)) return "—";
  if (v === 0) return "0 đồng";
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (a >= 1_000_000_000) return `${sign}${trimDecimal(a / 1_000_000_000)} tỷ`;
  if (a >= 1_000_000) return `${sign}${trimDecimal(a / 1_000_000)} triệu`;
  return `${sign}${groupThousands(a)} đồng`;
}

export function parseMoneyInput(s: string): number | null {
  if (typeof s !== "string") return null;
  const t = s.trim().toLowerCase().replace(/\s+/g, " ");
  if (!t || t.startsWith("-")) return null;
  // Nhận cả cách viết tắt quen thuộc: 500k, 5tr, 1,5tr, 350 triệu, 1,5 tỷ.
  const m = t.match(/^([\d.,]+)\s*(tỷ|ty|triệu|trieu|tr|k|đồng|dong|đ)?$/);
  if (!m) return null;
  const unit = m[2] ?? "";
  let numPart = m[1];
  let value: number;
  const multiplier =
    unit === "tỷ" || unit === "ty" ? 1_000_000_000 :
    unit === "triệu" || unit === "trieu" || unit === "tr" ? 1_000_000 :
    unit === "k" ? 1_000 : 0;
  if (multiplier > 0) {
    // Dấu phẩy là thập phân, dấu chấm là ngăn nghìn trong phần nguyên.
    const normalized = numPart.replace(/\./g, "").replace(",", ".");
    value = Number(normalized);
    if (!Number.isFinite(value)) return null;
    value *= multiplier;
  } else {
    numPart = numPart.replace(/[.,]/g, "");
    if (!/^\d+$/.test(numPart)) return null;
    value = Number(numPart);
  }
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

// ---------- Ngày ----------
export function todayIso(now = new Date()): string {
  // Ngày theo múi giờ Asia/Ho_Chi_Minh
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts; // yyyy-mm-dd
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const m = String(iso).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "—";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return formatDate(iso);
  const s = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return s.replace(",", "");
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  const pa = a.slice(0, 10).split("-").map(Number);
  const pb = b.slice(0, 10).split("-").map(Number);
  const da = Date.UTC(pa[0], pa[1] - 1, pa[2]);
  const db = Date.UTC(pb[0], pb[1] - 1, pb[2]);
  return Math.round((db - da) / 86_400_000);
}

// ---------- Chỉ số chiến dịch ----------
export interface CampaignTotals {
  spend: number;
  impressions: number;
  clicks: number;
  leads: number;
  visits: number;
  deals: number;
}
export interface CampaignMetrics {
  costPerLead: number | null;
  costPerVisit: number | null;
  costPerDeal: number | null;
  visitRate: number | null;
  dealRate: number | null;
  ctr: number | null;
}
function div(a: number, b: number): number | null {
  return b > 0 ? a / b : null;
}
export function campaignMetrics(t: CampaignTotals): CampaignMetrics {
  return {
    costPerLead: div(t.spend, t.leads),
    costPerVisit: div(t.spend, t.visits),
    costPerDeal: div(t.spend, t.deals),
    visitRate: div(t.visits, t.leads),
    dealRate: div(t.deals, t.visits),
    ctr: div(t.clicks, t.impressions),
  };
}
export function formatMetric(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "—";
  return groupThousands(v);
}
export function formatPercent(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "—";
  const pct = Math.round(v * 1000) / 10;
  return `${String(pct).replace(".", ",")}%`;
}

// ---------- CSV số liệu chiến dịch ----------
export interface CsvRow {
  day: string;
  spend: number;
  impressions: number;
  clicks: number;
  leads: number;
  visits: number;
  deals: number;
}
export interface CsvError {
  line: number;
  message: string;
}
const CSV_COLUMNS = [
  "ngay",
  "chi_tieu",
  "hien_thi",
  "nhap",
  "khach",
  "den_xem",
  "giao_dich",
] as const;

function parseCsvDate(s: string): string | null {
  const t = s.trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const iso = `${m[1]}-${m[2]}-${m[3]}`;
    return isRealDate(iso) ? iso : null;
  }
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return isRealDate(iso) ? iso : null;
  }
  return null;
}
function isRealDate(iso: string): boolean {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  );
}
function parseCsvNumber(s: string): number | null {
  const t = s.trim().replace(/\./g, "").replace(/\s/g, "");
  if (!/^-?\d+$/.test(t)) return null;
  return Number(t);
}

export function parseCampaignCsv(text: string): {
  rows: CsvRow[];
  errors: CsvError[];
} {
  const rows: CsvRow[] = [];
  const errors: CsvError[] = [];
  const lines = String(text ?? "").replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines.length === 0 || !lines[0].trim()) {
    return { rows, errors: [{ line: 1, message: "Tệp trống hoặc thiếu dòng tiêu đề." }] };
  }
  // Excel tiếng Việt thường xuất CSV ngăn cách bằng dấu chấm phẩy;
  // tự nhận diện dấu ngăn cách từ dòng tiêu đề.
  const delimiter =
    (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0)
      ? ";"
      : ",";
  const header = lines[0].split(delimiter).map((h) => h.trim().toLowerCase());
  const idx: Record<string, number> = {};
  for (const col of CSV_COLUMNS) {
    const i = header.indexOf(col);
    if (i === -1) {
      errors.push({ line: 1, message: `Thiếu cột "${col}" trong dòng tiêu đề.` });
    } else idx[col] = i;
  }
  if (errors.length > 0) return { rows: [], errors };

  const seenDays = new Set<string>();
  for (let ln = 2; ln <= lines.length; ln++) {
    const raw = lines[ln - 1];
    if (!raw.trim()) continue;
    const cells = raw.split(delimiter);
    if (cells.length < CSV_COLUMNS.length) {
      errors.push({ line: ln, message: "Dòng thiếu cột so với mẫu." });
      continue;
    }
    const day = parseCsvDate(cells[idx.ngay] ?? "");
    if (!day) {
      errors.push({ line: ln, message: "Ngày không đúng dạng yyyy-mm-dd hoặc dd/mm/yyyy." });
      continue;
    }
    if (seenDays.has(day)) {
      errors.push({ line: ln, message: `Ngày ${formatDate(day)} bị trùng trong tệp.` });
      continue;
    }
    const fields: Array<[keyof Omit<CsvRow, "day">, string]> = [
      ["spend", "chi_tieu"],
      ["impressions", "hien_thi"],
      ["clicks", "nhap"],
      ["leads", "khach"],
      ["visits", "den_xem"],
      ["deals", "giao_dich"],
    ];
    const row: CsvRow = {
      day,
      spend: 0,
      impressions: 0,
      clicks: 0,
      leads: 0,
      visits: 0,
      deals: 0,
    };
    let bad: string | null = null;
    for (const [key, col] of fields) {
      const v = parseCsvNumber(cells[idx[col]] ?? "");
      if (v === null) {
        bad = `Cột "${col}" không phải số nguyên.`;
        break;
      }
      if (v < 0) {
        bad = `Cột "${col}" không được âm.`;
        break;
      }
      row[key] = v;
    }
    if (bad) {
      errors.push({ line: ln, message: bad });
      continue;
    }
    seenDays.add(day);
    rows.push(row);
  }
  return { rows, errors };
}

// ---------- Luồng trạng thái ----------
export interface TransitionResult {
  ok: boolean;
  message: string;
}
const okResult: TransitionResult = { ok: true, message: "" };
function fail(message: string): TransitionResult {
  return { ok: false, message };
}

export function validateTaskTransition(
  from: string,
  to: string,
  role: string,
  isAssignee: boolean,
  isCreator = false,
): TransitionResult {
  if (!["de_xuat", "moi", "dang", "duyet", "xong", "huy"].includes(to))
    return fail("Trạng thái việc không hợp lệ.");
  if (from === to) return fail("Việc đã ở trạng thái này.");
  if (from === "huy") return fail("Việc đã bị từ chối là trạng thái cuối.");
  if (role === "truongphong") {
    const allowedTp: Record<string, string[]> = {
      de_xuat: ["moi", "huy"],
      moi: ["dang", "xong"],
      dang: ["duyet", "xong"],
      duyet: ["xong", "dang"],
      xong: ["dang"],
      huy: [],
    };
    if ((allowedTp[from] ?? []).includes(to)) return okResult;
    return fail("Bước chuyển trạng thái việc này không hợp lệ.");
  }
  // Người đề xuất chỉ rút lại đề xuất khi chưa được duyệt giao.
  if (from === "de_xuat" && to === "huy" && isCreator) return okResult;
  if (from === "de_xuat")
    return fail("Việc đang chờ trưởng phòng duyệt giao, chưa ai phải làm.");
  if (!isAssignee)
    return fail("Chỉ người được giao hoặc trưởng phòng mới chuyển được trạng thái.");
  const allowed: Record<string, string[]> = {
    moi: ["dang"],
    dang: ["duyet"],
    duyet: ["dang"],
    xong: [],
  };
  if ((allowed[from] ?? []).includes(to)) return okResult;
  if (to === "xong")
    return fail("Chỉ trưởng phòng mới duyệt hoàn thành việc. Hãy gửi duyệt trước.");
  if (from === "xong") return fail("Chỉ trưởng phòng mới mở lại việc đã hoàn thành.");
  return fail("Bước chuyển trạng thái này không hợp lệ.");
}
export function validateContentTransition(
  from: string,
  to: string,
  role: string,
  isOwner: boolean,
  policyChecked: boolean,
  isCreator = false,
): TransitionResult {
  if (!["de_xuat", "y", "lam", "duyet", "dang", "huy"].includes(to))
    return fail("Trạng thái bài không hợp lệ.");
  if (from === to) return fail("Bài đã ở trạng thái này.");
  if (from === "huy") return fail("Bài đã bị từ chối là trạng thái cuối.");
  if ((to === "duyet" || to === "dang") && !policyChecked)
    return fail("Chưa soát đủ danh sách quy định nên chưa gửi duyệt hoặc đăng được.");
  if (role === "truongphong") {
    const allowedTp: Record<string, string[]> = {
      de_xuat: ["y", "huy"],
      y: ["lam"],
      lam: ["duyet", "y", "dang"],
      duyet: ["dang", "lam"],
      dang: ["lam"],
      huy: [],
    };
    if ((allowedTp[from] ?? []).includes(to)) return okResult;
    return fail("Bước chuyển trạng thái bài này không hợp lệ.");
  }
  if (from === "de_xuat" && to === "huy" && isCreator) return okResult;
  if (from === "de_xuat")
    return fail("Bài đang chờ trưởng phòng duyệt giao, chưa ai phải làm.");
  if (!isOwner)
    return fail("Chỉ người làm bài hoặc trưởng phòng mới chuyển được trạng thái.");
  const allowed: Record<string, string[]> = {
    y: ["lam"],
    lam: ["duyet", "y"],
    duyet: ["lam"],
    dang: [],
  };
  if ((allowed[from] ?? []).includes(to)) return okResult;
  if (to === "dang") return fail("Chỉ trưởng phòng mới duyệt đăng bài.");
  return fail("Bước chuyển trạng thái này không hợp lệ.");
}

export function policyReady(checked: number, total: number): boolean {
  return total > 0 && checked >= total;
}

export function validateProposalTransition(
  from: string,
  to: string,
  role: string,
  isAuthor: boolean,
  decisionNote?: string,
): TransitionResult {
  if (from === to) return fail("Tờ trình đã ở trạng thái này.");
  if (from === "da_duyet") return fail("Tờ trình đã được duyệt là trạng thái cuối.");
  if (to === "khong_duyet" && !(decisionNote ?? "").trim())
    return fail("Không duyệt tờ trình bắt buộc ghi chú lý do.");
  if (role === "truongphong") {
    const allowedTp: Record<string, string[]> = {
      // Trưởng phòng soạn thì trình thẳng lên cấp trên, không chờ chính mình.
      // Tờ trình của nhân viên còn đang soạn thì chờ nhân viên gửi.
      soan: isAuthor ? ["da_trinh"] : [],
      cho_truong_phong: ["da_trinh", "da_duyet", "khong_duyet", "soan"],
      da_trinh: ["da_duyet", "khong_duyet"],
      khong_duyet: ["soan"],
      da_duyet: [],
    };
    if ((allowedTp[from] ?? []).includes(to)) return okResult;
    if (from === "soan" && !isAuthor)
      return fail("Tờ trình đang soạn, hãy chờ người soạn gửi trưởng phòng.");
    return fail("Bước chuyển trạng thái tờ trình này không hợp lệ.");
  }
  if (!isAuthor) return fail("Chỉ người soạn tờ trình hoặc trưởng phòng mới làm bước này.");
  const allowedAuthor: Record<string, string[]> = {
    soan: ["cho_truong_phong"],
    khong_duyet: ["soan"],
    // Rút lại để sửa khi còn chờ trưởng phòng.
    cho_truong_phong: ["soan"],
    da_trinh: [],
    da_duyet: [],
  };
  if ((allowedAuthor[from] ?? []).includes(to)) return okResult;
  return fail("Bước này do trưởng phòng thực hiện.");
}
export function validateDailyCumulative(
  input: { leads: number; visits: number; deals: number },
  others: { leads: number; visits: number; deals: number },
): TransitionResult {
  const all = [input.leads, input.visits, input.deals, others.leads, others.visits, others.deals];
  if (all.some((v) => !Number.isFinite(v) || v < 0))
    return fail("Số liệu không được âm.");
  const leads = input.leads + others.leads;
  const visits = input.visits + others.visits;
  const deals = input.deals + others.deals;
  if (visits > leads)
    return fail(
      `Tổng khách đến xem (${visits}) đang vượt tổng khách để lại thông tin (${leads}). Hãy kiểm tra lại số liệu.`,
    );
  if (deals > visits)
    return fail(
      `Tổng giao dịch (${deals}) đang vượt tổng khách đến xem (${visits}). Hãy kiểm tra lại số liệu.`,
    );
  return okResult;
}

export function budgetState(
  planned: number,
  spent: number,
): "ok" | "warn" | "danger" {
  if (planned <= 0) return spent > 0 ? "danger" : "ok";
  const ratio = spent / planned;
  if (ratio >= 1) return "danger";
  if (ratio >= 0.9) return "warn";
  return "ok";
}

export function proposalRefNo(year: number, seq: number): string {
  return `TT-${year}-${String(seq).padStart(3, "0")}`;
}

export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "du-an";
}
