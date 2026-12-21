"use client";

import { useEffect } from "react";

// Lớp tương tác dùng chung cho máy tính, không đổi chức năng:
// - nút gửi chuyển trạng thái đang xử lý, khóa bấm đúp;
// - nút có data-confirm hỏi lại trước khi xóa hoặc khóa;
// - mở biểu mẫu thu gọn thì đưa con trỏ vào ô đầu tiên.
export default function UxEnhancements() {
  useEffect(() => {
    // Quay lại đúng vị trí cuộn sau khi gửi biểu mẫu mà vẫn ở cùng trang
    // (tích soát quy định, bộ công cụ, mục chuẩn bị, lưu ngân sách...).
    // Biểu mẫu máy chủ điều hướng mềm nên theo dõi thay đổi địa chỉ trang.
    function restoreScroll() {
      try {
        const saved = sessionStorage.getItem("ux-scroll");
        if (!saved) return;
        const { path, y, t } = JSON.parse(saved) as { path: string; y: number; t: number };
        if (path === window.location.pathname && Date.now() - t < 15000 && y > 0) {
          sessionStorage.removeItem("ux-scroll");
          window.scrollTo(0, y);
        }
      } catch {
        // Bỏ qua nếu trình duyệt chặn bộ nhớ phiên.
      }
    }
    restoreScroll();
    let lastHref = window.location.href;
    const timer = window.setInterval(() => {
      if (window.location.href !== lastHref) {
        lastHref = window.location.href;
        restoreScroll();
      }
    }, 250);
    function onSubmit(e: SubmitEvent) {
      try {
        sessionStorage.setItem(
          "ux-scroll",
          JSON.stringify({ path: window.location.pathname, y: window.scrollY, t: Date.now() }),
        );
      } catch {
        // Bỏ qua nếu trình duyệt chặn bộ nhớ phiên.
      }
      const btn = e.submitter as HTMLButtonElement | null;
      if (!btn || btn.disabled) return;
      const original = btn.textContent ?? "";
      btn.dataset.originalText = original;
      // Vô hiệu hóa sau một nhịp để trình duyệt kịp gửi biểu mẫu.
      window.setTimeout(() => {
        btn.disabled = true;
        btn.textContent = "Đang xử lý…";
      }, 0);
    }
    function onClick(e: MouseEvent) {
      const target = (e.target as HTMLElement).closest<HTMLElement>("[data-confirm]");
      if (!target) return;
      const message = target.dataset.confirm ?? "Bạn có chắc chắn?";
      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    function onToggle(e: Event) {
      const details = e.target as HTMLDetailsElement;
      if (!details.open) return;
      const field = details.querySelector<HTMLElement>(
        "input:not([type=hidden]):not([type=file]), select, textarea",
      );
      field?.focus();
    }
    function onPageShow() {
      document
        .querySelectorAll<HTMLButtonElement>("button[disabled][data-original-text]")
        .forEach((btn) => {
          btn.disabled = false;
          btn.textContent = btn.dataset.originalText ?? btn.textContent;
          delete btn.dataset.originalText;
        });
    }
    document.addEventListener("submit", onSubmit);
    document.addEventListener("click", onClick, true);
    document.addEventListener("toggle", onToggle, true);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("submit", onSubmit);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("toggle", onToggle, true);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);
  return null;
}
