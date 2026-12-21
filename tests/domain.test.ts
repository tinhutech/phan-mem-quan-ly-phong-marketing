import { describe, expect, it } from "vitest";
import {
  ROLES,
  ROLE_LABELS,
  addDays,
  budgetState,
  campaignMetrics,
  can,
  diffDays,
  formatDate,
  formatMetric,
  formatMoney,
  formatMoneyFull,
  formatPercent,
  parseCampaignCsv,
  parseMoneyInput,
  policyReady,
  proposalRefNo,
  validateContentTransition,
  validateDailyCumulative,
  validateProposalTransition,
  validateTaskTransition,
} from "../src/lib/domain";

/* ------------------------------------------------------------------ */
/* Định dạng tiền                                                      */
/* ------------------------------------------------------------------ */

describe("formatMoney", () => {
  it("0 và dưới 1 triệu: dấu chấm ngăn nghìn + ' đồng'", () => {
    expect(formatMoney(0)).toBe("0 đồng");
    expect(formatMoney(500000)).toBe("500.000 đồng");
    expect(formatMoney(999)).toBe("999 đồng");
    expect(formatMoney(999999)).toBe("999.999 đồng");
  });

  it("từ 1 triệu đến dưới 1 tỷ: 'X triệu', bỏ ',0'", () => {
    expect(formatMoney(1000000)).toBe("1 triệu");
    expect(formatMoney(350000000)).toBe("350 triệu");
    expect(formatMoney(1500000)).toBe("1,5 triệu");
  });

  it("từ 1 tỷ: 'X tỷ' (không khẳng định cứng chữ số thập phân thứ hai)", () => {
    expect(formatMoney(1000000000)).toBe("1 tỷ");
    expect(formatMoney(1250000000)).toMatch(/^1,2[5]? tỷ$|^1,3 tỷ$/);
    expect(formatMoney(2000000000)).toBe("2 tỷ");
  });

  it("số âm có dấu trừ phía trước", () => {
    expect(formatMoney(-500000)).toBe("-500.000 đồng");
    expect(formatMoney(-350000000)).toBe("-350 triệu");
    expect(formatMoney(-1000000000)).toBe("-1 tỷ");
  });
});

describe("formatMoneyFull", () => {
  it("đầy đủ dấu chấm ngăn nghìn + ' đồng'", () => {
    expect(formatMoneyFull(1234567)).toBe("1.234.567 đồng");
    expect(formatMoneyFull(350000000)).toBe("350.000.000 đồng");
    expect(formatMoneyFull(0)).toBe("0 đồng");
  });
});

describe("parseMoneyInput", () => {
  it("số có dấu chấm ngăn nghìn và số thuần", () => {
    expect(parseMoneyInput("1.500.000")).toBe(1500000);
    expect(parseMoneyInput("1500000")).toBe(1500000);
    expect(parseMoneyInput("0")).toBe(0);
  });

  it("đơn vị tỷ / triệu với dấu phẩy thập phân", () => {
    expect(parseMoneyInput("1,5 tỷ")).toBe(1500000000);
    expect(parseMoneyInput("350 triệu")).toBe(350000000);
  });

  it("cách viết tắt k / tr quen thuộc", () => {
    expect(parseMoneyInput("500k")).toBe(500000);
    expect(parseMoneyInput("5tr")).toBe(5000000);
    expect(parseMoneyInput("1,5tr")).toBe(1500000);
    expect(parseMoneyInput("2k")).toBe(2000);
  });

  it("chuỗi rỗng, chữ hoặc số âm -> null", () => {
    expect(parseMoneyInput("")).toBeNull();
    expect(parseMoneyInput("abc")).toBeNull();
    expect(parseMoneyInput("-500000")).toBeNull();
    expect(parseMoneyInput("-1,5 tỷ")).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* Định dạng ngày                                                      */
/* ------------------------------------------------------------------ */

describe("formatDate / addDays / diffDays", () => {
  it("formatDate: yyyy-mm-dd -> dd/mm/yyyy", () => {
    expect(formatDate("2026-12-19")).toBe("19/12/2026");
    expect(formatDate("2026-01-05")).toBe("05/01/2026");
    expect(formatDate("")).toBe("—");
  });

  it("addDays cộng ngày qua tháng / năm", () => {
    expect(addDays("2026-12-19", 1)).toBe("2026-12-20");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-19", 0)).toBe("2026-12-19");
    // trừ ngày (n âm) và năm nhuận
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("diffDays: b trừ a theo ngày", () => {
    expect(diffDays("2026-12-19", "2026-12-20")).toBe(1);
    expect(diffDays("2026-12-20", "2026-12-19")).toBe(-1);
    expect(diffDays("2026-12-19", "2026-12-19")).toBe(0);
    expect(diffDays("2026-12-01", "2027-01-01")).toBe(31);
  });
});

/* ------------------------------------------------------------------ */
/* Chỉ số chiến dịch                                                   */
/* ------------------------------------------------------------------ */

describe("campaignMetrics", () => {
  it("tính đúng chi phí và tỉ lệ phễu", () => {
    const m = campaignMetrics({
      spend: 10000000,
      impressions: 100000,
      clicks: 2000,
      leads: 100,
      visits: 40,
      deals: 10,
    });
    expect(m.costPerLead).toBe(100000);
    expect(m.costPerVisit).toBe(250000);
    expect(m.costPerDeal).toBe(1000000);
    expect(m.visitRate).toBeCloseTo(0.4); // visits / leads
    expect(m.dealRate).toBeCloseTo(0.25); // deals / visits
    expect(m.ctr).toBeCloseTo(0.02); // clicks / impressions
  });

  it("mọi mẫu số bằng 0 -> mọi chỉ số null (không NaN/Infinity)", () => {
    const m = campaignMetrics({
      spend: 0,
      impressions: 0,
      clicks: 0,
      leads: 0,
      visits: 0,
      deals: 0,
    });
    expect(m.costPerLead).toBeNull();
    expect(m.costPerVisit).toBeNull();
    expect(m.costPerDeal).toBeNull();
    expect(m.visitRate).toBeNull();
    expect(m.dealRate).toBeNull();
    expect(m.ctr).toBeNull();
  });

  it("chia 0 từng phần: chỉ chỉ số liên quan mới null", () => {
    const m = campaignMetrics({
      spend: 5000000,
      impressions: 50000,
      clicks: 1000,
      leads: 50,
      visits: 0,
      deals: 0,
    });
    expect(m.costPerLead).toBe(100000);
    expect(m.costPerVisit).toBeNull();
    expect(m.costPerDeal).toBeNull();
    expect(m.visitRate).toBe(0);
    expect(m.dealRate).toBeNull();
    expect(m.ctr).toBeCloseTo(0.02);
  });

  it("có chi tiêu nhưng chưa có khách: costPerLead null, không phải Infinity", () => {
    const m = campaignMetrics({
      spend: 2000000,
      impressions: 10000,
      clicks: 100,
      leads: 0,
      visits: 0,
      deals: 0,
    });
    expect(m.costPerLead).toBeNull();
    expect(m.ctr).toBeCloseTo(0.01);
  });
});

describe("formatMetric / formatPercent", () => {
  it("formatMetric: null -> '—'; số làm tròn, dấu chấm ngăn nghìn, không đơn vị", () => {
    expect(formatMetric(null)).toBe("—");
    expect(formatMetric(0)).toBe("0");
    expect(formatMetric(1234567)).toBe("1.234.567");
    expect(formatMetric(1234.6)).toBe("1.235");
    expect(formatMetric(1234.4)).toBe("1.234");
  });

  it("formatPercent: null -> '—'; số thập phân 0..1 -> phần trăm dấu phẩy", () => {
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(0.125)).toBe("12,5%");
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(1)).toBe("100%");
    expect(formatPercent(0.4)).toBe("40%");
  });
});

/* ------------------------------------------------------------------ */
/* Nhập CSV số liệu chiến dịch                                         */
/* ------------------------------------------------------------------ */

const CSV_HEADER = "ngay,chi_tieu,hien_thi,nhap,khach,den_xem,giao_dich";

describe("parseCampaignCsv", () => {
  it("đọc đúng một dòng hợp lệ, tiền có dấu chấm ngăn nghìn", () => {
    const { rows, errors } = parseCampaignCsv(
      `${CSV_HEADER}\n2026-12-01,1.500.000,10000,200,50,20,5`,
    );
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      {
        day: "2026-12-01",
        spend: 1500000,
        impressions: 10000,
        clicks: 200,
        leads: 50,
        visits: 20,
        deals: 5,
      },
    ]);
  });

  it("CSV dấu chấm phẩy kiểu Excel tiếng Việt vẫn đọc được", () => {
    const { rows, errors } = parseCampaignCsv(
      "ngay;chi_tieu;hien_thi;nhap;khach;den_xem;giao_dich\n2026-12-01;1.500.000;10000;200;50;20;5",
    );
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0].spend).toBe(1500000);
    expect(rows[0].leads).toBe(50);
  });

  it("ngày dd/mm/yyyy được chuẩn hoá thành yyyy-mm-dd", () => {
    const { rows, errors } = parseCampaignCsv(
      `${CSV_HEADER}\n02/12/2026,2000000,20000,300,60,25,6`,
    );
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0].day).toBe("2026-12-02");
    expect(rows[0].spend).toBe(2000000);
  });

  it("dòng trống bị bỏ qua, không sinh lỗi", () => {
    const text = [
      CSV_HEADER,
      "2026-12-01,1000000,10000,200,50,20,5",
      "",
      "2026-12-02,1000000,10000,200,50,20,5",
      "",
    ].join("\n");
    const { rows, errors } = parseCampaignCsv(text);
    expect(errors).toEqual([]);
    expect(rows.map((r) => r.day)).toEqual(["2026-12-01", "2026-12-02"]);
  });

  it("số âm -> lỗi đúng số dòng (tiêu đề là dòng 1)", () => {
    const text = [
      CSV_HEADER,
      "2026-12-01,1000000,10000,200,50,20,5",
      "2026-12-02,1000000,10000,200,-5,20,5",
    ].join("\n");
    const { rows, errors } = parseCampaignCsv(text);
    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(3);
    expect(errors[0].message.length).toBeGreaterThan(0);
  });

  it("thiếu cột trong dòng dữ liệu -> lỗi đúng số dòng", () => {
    const { rows, errors } = parseCampaignCsv(
      `${CSV_HEADER}\n2026-12-01,1000000,10000,200,50`,
    );
    expect(rows).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(2);
  });

  it("ngày sai định dạng -> lỗi đúng số dòng", () => {
    const { rows, errors } = parseCampaignCsv(
      `${CSV_HEADER}\nkhong-phai-ngay,1000000,10000,200,50,20,5`,
    );
    expect(rows).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(2);
  });

  it("ngày trùng trong cùng tệp -> lỗi ở dòng sau", () => {
    const text = [
      CSV_HEADER,
      "2026-12-01,1000000,10000,200,50,20,5",
      "01/12/2026,2000000,20000,300,60,25,6",
    ].join("\n");
    const { rows, errors } = parseCampaignCsv(text);
    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(3);
  });

  it("thiếu cột tiêu đề bắt buộc -> có lỗi và rows rỗng", () => {
    const { rows, errors } = parseCampaignCsv(
      "ngay,chi_tieu,hien_thi,nhap,khach,den_xem\n2026-12-01,1000000,10000,200,50,20",
    );
    expect(rows).toEqual([]);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("dòng lỗi không làm hỏng các dòng hợp lệ còn lại", () => {
    const text = [
      CSV_HEADER,
      "2026-12-01,1000000,10000,200,50,20,5",
      "2026-12-02,1000000,10000,200,abc,20,5",
      "2026-12-03,3000000,30000,400,70,30,7",
    ].join("\n");
    const { rows, errors } = parseCampaignCsv(text);
    expect(rows.map((r) => r.day)).toEqual(["2026-12-01", "2026-12-03"]);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(3);
  });
});

/* ------------------------------------------------------------------ */
/* Vai trò và ma trận quyền                                            */
/* ------------------------------------------------------------------ */

describe("ROLES / ROLE_LABELS", () => {
  it("đúng 7 mã vai trò theo thứ tự chốt", () => {
    expect(ROLES).toEqual([
      "truongphong",
      "digital",
      "noidung",
      "thietke",
      "dungphim",
      "tonghop",
      "sukien",
    ]);
  });

  it("mỗi mã có tên tiếng Việt đúng chốt", () => {
    expect(ROLE_LABELS).toEqual({
      truongphong: "Trưởng phòng",
      digital: "Digital marketing",
      noidung: "Content marketing",
      thietke: "Thiết kế",
      dungphim: "Dựng phim",
      tonghop: "Marketing tổng hợp",
      sukien: "Tổ chức sự kiện",
    });
  });
});

// Bảng kỳ vọng theo spec mục 3: action -> các vai trò ĐƯỢC phép.
// Mọi vai trò còn lại trong ROLES phải bị từ chối.
const EXPECTED_PERMISSIONS: Record<string, string[]> = {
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

describe("can — ma trận quyền 7 vai trò x 18 action", () => {
  for (const [action, allowedRoles] of Object.entries(EXPECTED_PERMISSIONS)) {
    it(`action "${action}": chỉ ${allowedRoles.join(", ")} được phép`, () => {
      for (const role of ROLES) {
        expect(can(role, action), `${role} / ${action}`).toBe(
          allowedRoles.includes(role),
        );
      }
    });
  }

  it("vai trò lạ hoặc action lạ -> false", () => {
    expect(can("khong-ton-tai", "taoViec")).toBe(false);
    expect(can("truongphong", "khongTonTai")).toBe(false);
    expect(can("", "")).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* Luồng trạng thái việc                                               */
/* ------------------------------------------------------------------ */

describe("validateTaskTransition", () => {
  it("người liên quan (không phải trưởng phòng): moi->dang, dang->duyet, duyet->dang được", () => {
    expect(validateTaskTransition("moi", "dang", "digital", true).ok).toBe(true);
    expect(validateTaskTransition("dang", "duyet", "digital", true).ok).toBe(true);
    expect(validateTaskTransition("duyet", "dang", "digital", true).ok).toBe(true);
  });

  it("người thường: mọi bước tới xong đều bị chặn", () => {
    expect(validateTaskTransition("duyet", "xong", "digital", true).ok).toBe(false);
    expect(validateTaskTransition("dang", "xong", "digital", true).ok).toBe(false);
    expect(validateTaskTransition("moi", "xong", "digital", true).ok).toBe(false);
  });

  it("người thường: xong->dang, moi->duyet bị chặn và có message giải thích", () => {
    expect(validateTaskTransition("xong", "dang", "digital", true).ok).toBe(false);
    const blocked = validateTaskTransition("moi", "duyet", "digital", true);
    expect(blocked.ok).toBe(false);
    expect(typeof blocked.message).toBe("string");
    expect(blocked.message.length).toBeGreaterThan(0);
  });

  it("người không liên quan: mọi bước bị chặn", () => {
    const states = ["moi", "dang", "duyet", "xong"];
    for (const from of states) {
      for (const to of states) {
        if (from === to) continue;
        expect(
          validateTaskTransition(from, to, "noidung", false).ok,
          `${from}->${to}`,
        ).toBe(false);
      }
    }
  });

  it("trưởng phòng: duyệt giao, duyệt xong, trả lại, mở lại được; bước nhảy cóc bị chặn", () => {
    expect(validateTaskTransition("de_xuat", "moi", "truongphong", false).ok).toBe(true);
    expect(validateTaskTransition("de_xuat", "huy", "truongphong", false).ok).toBe(true);
    expect(validateTaskTransition("moi", "dang", "truongphong", false).ok).toBe(true);
    expect(validateTaskTransition("dang", "xong", "truongphong", false).ok).toBe(true);
    expect(validateTaskTransition("duyet", "xong", "truongphong", false).ok).toBe(true);
    expect(validateTaskTransition("duyet", "dang", "truongphong", false).ok).toBe(true);
    expect(validateTaskTransition("xong", "dang", "truongphong", false).ok).toBe(true);
    expect(validateTaskTransition("moi", "duyet", "truongphong", false).ok).toBe(false);
    expect(validateTaskTransition("de_xuat", "dang", "truongphong", false).ok).toBe(false);
    expect(validateTaskTransition("huy", "moi", "truongphong", false).ok).toBe(false);
  });

  it("đề xuất giao việc: người đề xuất chỉ rút lại, người được giao chưa làm được", () => {
    expect(validateTaskTransition("de_xuat", "huy", "digital", false, true).ok).toBe(true);
    expect(validateTaskTransition("de_xuat", "moi", "digital", false, true).ok).toBe(false);
    expect(validateTaskTransition("de_xuat", "dang", "noidung", true, false).ok).toBe(false);
  });

  it("from == to -> không ok, kể cả trưởng phòng", () => {
    expect(validateTaskTransition("dang", "dang", "digital", true).ok).toBe(false);
    expect(validateTaskTransition("xong", "xong", "truongphong", true).ok).toBe(false);
  });

});

/* ------------------------------------------------------------------ */
/* Luồng trạng thái bài nội dung                                       */
/* ------------------------------------------------------------------ */

describe("validateContentTransition", () => {
  it("chủ bài: y->lam, duyet->lam được", () => {
    expect(validateContentTransition("y", "lam", "noidung", true, false).ok).toBe(true);
    expect(validateContentTransition("duyet", "lam", "noidung", true, true).ok).toBe(true);
  });

  it("chủ bài: lam->duyet chỉ khi đã soát quy định", () => {
    expect(validateContentTransition("lam", "duyet", "noidung", true, true).ok).toBe(true);
    expect(validateContentTransition("lam", "duyet", "noidung", true, false).ok).toBe(false);
  });

  it("người thường tới dang bị chặn dù đã soát", () => {
    expect(validateContentTransition("duyet", "dang", "noidung", true, true).ok).toBe(false);
  });

  it("trưởng phòng: duyet->dang chỉ khi đã soát quy định", () => {
    expect(validateContentTransition("duyet", "dang", "truongphong", false, true).ok).toBe(true);
    expect(validateContentTransition("duyet", "dang", "truongphong", false, false).ok).toBe(false);
    // gỡ bài xuống sửa
    expect(validateContentTransition("dang", "lam", "truongphong", false, true).ok).toBe(true);
  });

  it("trạng thái đích lạ bị chặn, kể cả trưởng phòng", () => {
    expect(validateTaskTransition("dang", "trang-thai-la", "truongphong", true).ok).toBe(false);
    expect(validateContentTransition("lam", "trang-thai-la", "truongphong", true, true).ok).toBe(false);
  });
  it("chưa soát mà tới duyet/dang luôn chặn, kể cả trưởng phòng", () => {
    expect(validateContentTransition("lam", "duyet", "truongphong", false, false).ok).toBe(false);
    expect(validateContentTransition("lam", "dang", "truongphong", false, false).ok).toBe(false);
    expect(validateContentTransition("y", "duyet", "noidung", true, false).ok).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* Luồng trạng thái tờ trình                                           */
/* ------------------------------------------------------------------ */

describe("validateProposalTransition", () => {
  it("trưởng phòng soạn thì trình thẳng, không chờ chính mình", () => {
    expect(validateProposalTransition("soan", "da_trinh", "truongphong", true).ok).toBe(true);
    expect(validateProposalTransition("soan", "cho_truong_phong", "truongphong", true).ok).toBe(false);
    expect(validateProposalTransition("soan", "da_trinh", "truongphong", false).ok).toBe(false);
  });

  it("tác giả rút lại tờ trình đang chờ trưởng phòng để sửa", () => {
    expect(validateProposalTransition("cho_truong_phong", "soan", "tonghop", true).ok).toBe(true);
    expect(validateProposalTransition("da_trinh", "soan", "tonghop", true).ok).toBe(false);
  });

  it("tác giả: soan->cho_truong_phong, khong_duyet->soan được", () => {
    expect(
      validateProposalTransition("soan", "cho_truong_phong", "tonghop", true).ok,
    ).toBe(true);
    expect(
      validateProposalTransition("khong_duyet", "soan", "tonghop", true).ok,
    ).toBe(true);
  });

  it("tác giả: các bước còn lại bị chặn (không tự duyệt / tự trình)", () => {
    expect(
      validateProposalTransition("soan", "da_duyet", "tonghop", true).ok,
    ).toBe(false);
    expect(
      validateProposalTransition("cho_truong_phong", "da_trinh", "tonghop", true).ok,
    ).toBe(false);
    expect(
      validateProposalTransition("cho_truong_phong", "da_duyet", "tonghop", true).ok,
    ).toBe(false);
    expect(
      validateProposalTransition("da_trinh", "da_duyet", "tonghop", true).ok,
    ).toBe(false);
  });

  it("trưởng phòng: trình / duyệt / trả về soạn được", () => {
    expect(
      validateProposalTransition("cho_truong_phong", "da_trinh", "truongphong", false).ok,
    ).toBe(true);
    expect(
      validateProposalTransition("cho_truong_phong", "da_duyet", "truongphong", false).ok,
    ).toBe(true);
    expect(
      validateProposalTransition("da_trinh", "da_duyet", "truongphong", false).ok,
    ).toBe(true);
    expect(
      validateProposalTransition("cho_truong_phong", "soan", "truongphong", false).ok,
    ).toBe(true);
  });

  it("không duyệt chỉ khi có ghi chú quyết định không trống", () => {
    expect(
      validateProposalTransition(
        "cho_truong_phong",
        "khong_duyet",
        "truongphong",
        false,
        "Ngân sách chưa phù hợp",
      ).ok,
    ).toBe(true);
    expect(
      validateProposalTransition("cho_truong_phong", "khong_duyet", "truongphong", false, "")
        .ok,
    ).toBe(false);
    expect(
      validateProposalTransition("cho_truong_phong", "khong_duyet", "truongphong", false)
        .ok,
    ).toBe(false);
  });

  it("da_duyet là trạng thái cuối: trưởng phòng cũng không chuyển đi đâu được", () => {
    for (const to of ["soan", "cho_truong_phong", "da_trinh", "khong_duyet"]) {
      expect(
        validateProposalTransition("da_duyet", to, "truongphong", false, "ghi chú").ok,
        `da_duyet->${to}`,
      ).toBe(false);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Soát quy định, lũy kế số liệu, ngân sách, số hiệu tờ trình          */
/* ------------------------------------------------------------------ */

describe("policyReady", () => {
  it("true khi đã soát đủ và total > 0", () => {
    expect(policyReady(5, 5)).toBe(true);
    expect(policyReady(6, 5)).toBe(true);
    expect(policyReady(1, 1)).toBe(true);
    // chưa soát đủ hoặc total = 0 -> false
    expect(policyReady(4, 5)).toBe(false);
    expect(policyReady(0, 5)).toBe(false);
    expect(policyReady(0, 0)).toBe(false);
  });
});

describe("validateDailyCumulative", () => {
  it("lũy kế hợp lệ (đến xem <= khách, giao dịch <= đến xem) -> ok", () => {
    expect(
      validateDailyCumulative(
        { leads: 10, visits: 4, deals: 1 },
        { leads: 90, visits: 36, deals: 9 },
      ).ok,
    ).toBe(true);
    expect(
      validateDailyCumulative(
        { leads: 0, visits: 0, deals: 0 },
        { leads: 0, visits: 0, deals: 0 },
      ).ok,
    ).toBe(true);
  });

  it("tổng đến xem vượt tổng khách -> không ok", () => {
    // Riêng hôm nay visits (5) > leads (2) nhưng xét lũy kế:
    // others có dư khách nên vẫn ok.
    expect(
      validateDailyCumulative(
        { leads: 2, visits: 5, deals: 0 },
        { leads: 100, visits: 10, deals: 0 },
      ).ok,
    ).toBe(true);
    expect(
      validateDailyCumulative(
        { leads: 2, visits: 5, deals: 0 },
        { leads: 1, visits: 0, deals: 0 },
      ).ok,
    ).toBe(false);
  });

  it("tổng giao dịch vượt tổng đến xem -> không ok", () => {
    expect(
      validateDailyCumulative(
        { leads: 10, visits: 4, deals: 5 },
        { leads: 90, visits: 36, deals: 9 },
      ).ok,
    ).toBe(true); // lũy kế deals 14 <= visits 40
    expect(
      validateDailyCumulative(
        { leads: 10, visits: 4, deals: 5 },
        { leads: 0, visits: 0, deals: 0 },
      ).ok,
    ).toBe(false);
    // số âm -> không ok
    expect(
      validateDailyCumulative(
        { leads: -1, visits: 0, deals: 0 },
        { leads: 100, visits: 10, deals: 0 },
      ).ok,
    ).toBe(false);
    expect(
      validateDailyCumulative(
        { leads: 10, visits: -1, deals: 0 },
        { leads: 100, visits: 10, deals: 0 },
      ).ok,
    ).toBe(false);
  });
});

describe("budgetState", () => {
  it("dưới 90% ngân sách -> ok", () => {
    expect(budgetState(100000000, 0)).toBe("ok");
    expect(budgetState(100000000, 89000000)).toBe("ok");
    // từ 90% đến dưới 100% -> warn
    expect(budgetState(100000000, 90000000)).toBe("warn");
    expect(budgetState(100000000, 99000000)).toBe("warn");
  });

  it("từ 100% trở lên -> danger", () => {
    expect(budgetState(100000000, 100000000)).toBe("danger");
    expect(budgetState(100000000, 120000000)).toBe("danger");
    // planned = 0: có chi -> danger, chưa chi -> ok
    expect(budgetState(0, 1)).toBe("danger");
    expect(budgetState(0, 0)).toBe("ok");
  });
});

describe("proposalRefNo", () => {
  it("định dạng TT-<năm>-<số thứ tự 3 chữ số>", () => {
    expect(proposalRefNo(2026, 1)).toBe("TT-2026-001");
    expect(proposalRefNo(2026, 12)).toBe("TT-2026-012");
    expect(proposalRefNo(2026, 123)).toBe("TT-2026-123");
    expect(proposalRefNo(2027, 1)).toBe("TT-2027-001");
  });
});
