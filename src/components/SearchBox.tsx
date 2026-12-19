"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface ResultItem { title: string; href: string }
interface ResultGroup { label: string; items: ResultItem[] }

export default function SearchBox() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<ResultGroup[]>([]);
  const [loading, setLoading] = useState(false);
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
    const controller = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/tim-kiem?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (res.ok) setGroups((await res.json()) as ResultGroup[]);
      } catch {
        if (!controller.signal.aborted) setGroups([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => { clearTimeout(t); controller.abort(); };
  }, [query, open]);

  return (
    <>
      <button
        type="button"
        className="btn search-trigger"
        onClick={() => setOpen(true)}
        aria-label="Tìm kiếm chung"
      >
        <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
          </svg>
          Tìm dự án, việc, bài đăng…
        </span>
        <kbd>Ctrl K</kbd>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tìm kiếm chung"
          className="search-overlay"
          onClick={() => setOpen(false)}
        >
          <div
            className="card search-dialog"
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
            {query.trim().length < 2 ? (
              <p className="muted small" style={{ marginBottom: 0 }}>
                Gõ tên dự án, việc, bài đăng, chiến dịch, sự kiện, tờ trình hoặc đối tác.
              </p>
            ) : loading ? (
              <p className="muted" style={{ marginBottom: 0 }}>Đang tìm…</p>
            ) : groups.length === 0 ? (
              <p className="muted" style={{ marginBottom: 0 }}>
                Không tìm thấy kết quả phù hợp. Thử từ khóa ngắn hơn.
              </p>
            ) : null}
            {groups.map((g) => (
              <div key={g.label} style={{ marginTop: 16 }}>
                <div className="small muted" style={{ fontWeight: 600 }}>{g.label}</div>
                {g.items.map((item) => (
                  <button
                    key={item.href + item.title}
                    type="button"
                    className="search-result"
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
