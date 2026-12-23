"use client";

import { useEffect, useId, useRef, useState } from "react";
import "flag-icons/css/flag-icons.min.css";
import { cn } from "@/lib/utils";
import { COUNTRY_DIAL_CODES } from "@/lib/country-codes";

interface CountryCodeSelectProps {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
  className?: string;
}

export function CountryCodeSelect({ value, onChange, disabled, className }: CountryCodeSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeAheadRef = useRef({ buffer: "", timer: 0 as unknown as ReturnType<typeof setTimeout> });
  const activeRef = useRef(value);
  const [activeCode, setActiveCode] = useState(value);
  const listId = useId();
  const selected = COUNTRY_DIAL_CODES.find((c) => c.code === value) ?? COUNTRY_DIAL_CODES[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const typeAhead = typeAheadRef.current;
    const highlight = (code: string) => {
      activeRef.current = code;
      setActiveCode(code);
      listRef.current?.querySelector(`[data-code="${code}"]`)?.scrollIntoView({ block: "nearest" });
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        onChange(activeRef.current);
        setOpen(false);
        return;
      }
      if (e.key === "Tab") {
        setOpen(false);
        return;
      }
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        const idx = COUNTRY_DIAL_CODES.findIndex((c) => c.code === activeRef.current);
        const last = COUNTRY_DIAL_CODES.length - 1;
        const next =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : e.key === "ArrowDown"
                ? Math.min(idx + 1, last)
                : Math.max(idx - 1, 0);
        highlight(COUNTRY_DIAL_CODES[next].code);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || !/\S/.test(e.key)) return;

      clearTimeout(typeAhead.timer);
      typeAhead.buffer += e.key.toLowerCase();
      typeAhead.timer = setTimeout(() => {
        typeAhead.buffer = "";
      }, 700);

      const match = COUNTRY_DIAL_CODES.find((c) => c.name.toLowerCase().startsWith(typeAhead.buffer));
      if (match) {
        e.preventDefault();
        highlight(match.code);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      clearTimeout(typeAhead.timer);
      typeAhead.buffer = "";
    };
  }, [open, onChange]);

  useEffect(() => {
    if (open) {
      activeRef.current = value;
      setActiveCode(value);
      listRef.current?.querySelector(`[data-code="${value}"]`)?.scrollIntoView({ block: "nearest" });
    }
    // Only scroll to the current selection when the list opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative shrink-0", className)}>
      <button
        type="button"
        aria-label="Country code"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "h-full flex items-center gap-2 px-3 rounded-xl",
          "bg-romantic-surface/80 border border-romantic-blush/30 text-romantic-ink",
          "focus:outline-none focus:ring-2 focus:ring-romantic-gold/50 focus:border-romantic-gold/50",
          "transition-all duration-200",
          "disabled:opacity-60 disabled:cursor-not-allowed"
        )}
      >
        <span className={`fi fi-${selected.code.toLowerCase()} rounded-[2px]`} aria-hidden />
        <span>+{selected.dial}</span>
        <svg
          className={cn("w-3 h-3 text-romantic-ink/65 transition-transform", open && "rotate-180")}
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M2 4l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Country code"
          className={cn(
            "absolute left-0 top-full mt-1 z-20 w-64 max-h-64 overflow-y-auto",
            "rounded-xl bg-romantic-surface border border-romantic-blush/40 shadow-xl py-1"
          )}
        >
          {COUNTRY_DIAL_CODES.map((c) => (
            <li key={c.code} role="option" aria-selected={c.code === value} data-code={c.code}>
              <button
                type="button"
                tabIndex={-1}
                onMouseEnter={() => {
                  activeRef.current = c.code;
                  setActiveCode(c.code);
                }}
                onClick={() => {
                  onChange(c.code);
                  setOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 text-left text-base text-romantic-ink",
                  c.code === activeCode && "bg-romantic-blush/20",
                  c.code === value && "font-medium"
                )}
              >
                <span className={`fi fi-${c.code.toLowerCase()} rounded-[2px]`} aria-hidden />
                <span className="flex-1 truncate">{c.name}</span>
                <span className="text-romantic-ink/75">+{c.dial}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
