"use client";

import { useState } from "react";
import { parseMoneyInput, formatMoneyFull } from "@/lib/domain";

// Ô nhập tiền: hiện ngay số tiền đã hiểu bên dưới ô để người nhập
// yên tâm không thừa hay thiếu số 0. Cách đọc số ở máy chủ giữ nguyên.
export default function MoneyInput({
  id,
  name,
  defaultValue = "",
  placeholder,
  required = false,
}: {
  id: string;
  name: string;
  defaultValue?: string | number;
  placeholder?: string;
  required?: boolean;
}) {
  const [value, setValue] = useState(() => {
    const raw = String(defaultValue ?? "");
    // Số có sẵn thì ngăn nghìn ngay từ đầu cho dễ đọc.
    return /^\d+$/.test(raw.trim()) ? Number(raw.trim()).toLocaleString("vi-VN") : raw;
  });
  const parsed = value.trim() ? parseMoneyInput(value) : null;
  return (
    <>
      <input
        id={id}
        name={name}
        className="input"
        value={value}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => {
          // Số thuần thì tự ngăn nghìn cho dễ đọc khi rời ô.
          if (/^\d+$/.test(value.trim())) {
            setValue(Number(value.trim()).toLocaleString("vi-VN"));
          }
        }}
      />
      {value.trim() ? (
        <p className="money-preview" aria-live="polite">
          {parsed !== null
            ? `= ${formatMoneyFull(parsed)}`
            : "Chưa đọc được số tiền, hãy nhập như 50 triệu, 5tr hoặc 500k."}
        </p>
      ) : null}
    </>
  );
}
