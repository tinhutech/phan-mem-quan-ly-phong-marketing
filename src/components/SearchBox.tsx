"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface ResultItem { title: string; href: string }
interface ResultGroup { label: string; items: ResultItem[] }

export default function SearchBox() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<ResultGroup[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setGroups([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/tim-kiem?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) setGroups((await res.json()) as ResultGroup[]);
      } catch {
        setGroups([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [query, open]);

  return (
    <>
      <button
        type="button"
        className="btn"
        onClick={() => setOpen(true)}
        style={{ minWidth: 260, justifyContent: "space-between", color: "var(--muted)" }}
        aria-label="Tìm kiếm chung"
      >
        <span>Tìm dự án, việc, bài đăng…</span>
        <span className="small">Ctrl K</span>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tìm kiếm chung"
          style={{
            position: "fixed", inset: 0, background: "rgba(29,35,48,0.35)",
            zIndex: 50, display: "flex", justifyContent: "center", paddingTop: 80,
          }}
          onClick={() => setOpen(false)}
        >
          <div
            className="card"
            style={{ width: "min(640px, 92vw)", height: "fit-content", maxHeight: "70vh", overflow: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <label className="label" htmlFor="tim-kiem-chung">Tìm kiếm chung</label>
            <input
              id="tim-kiem-chung"
              ref={inputRef}
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập ít nhất 2 ký tự, ví dụ: An Bình"
            />
            {query.trim().length >= 2 && groups.length === 0 ? (
              <p className="muted">Không tìm thấy kết quả phù hợp.</p>
            ) : null}
            {groups.map((g) => (
              <div key={g.label} style={{ marginTop: 16 }}>
                <div className="small muted" style={{ fontWeight: 600 }}>{g.label}</div>
                {g.items.map((item) => (
                  <button
                    key={item.href + item.title}
                    type="button"
                    className="btn"
                    style={{ display: "block", width: "100%", textAlign: "left", border: "none", marginTop: 4 }}
                    onClick={() => {
                      setOpen(false);
                      router.push(item.href);
                    }}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
