import React, { useState, useRef, useEffect } from "react";

interface DropdownProps {
  trigger: React.ReactNode;
  items: { label: string; icon?: React.ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean }[];
  align?: "left" | "right";
  className?: string;
}

export function Dropdown({ trigger, items, align = "right", className = "" }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [openUpward, setOpenUpward] = useState(false);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "Escape") {
        setOpen(false);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIndex((prev) => (prev + 1) % items.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIndex((prev) => (prev - 1 + items.length) % items.length);
      } else if (e.key === "Enter" && focusedIndex >= 0 && items[focusedIndex]) {
        e.preventDefault();
        if (!items[focusedIndex].disabled) {
          items[focusedIndex].onClick();
          setOpen(false);
        }
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, focusedIndex, items]);

  useEffect(() => {
    if (open) {
      setFocusedIndex(-1);
      if (ref.current) {
        const rect = ref.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const estimatedHeight = items.length * 40 + 20;
        if (spaceBelow < estimatedHeight && rect.top > estimatedHeight) {
          setOpenUpward(true);
        } else {
          setOpenUpward(false);
        }
      }
    }
  }, [open, items.length]);

  useEffect(() => {
    if (focusedIndex >= 0 && menuRef.current) {
      const buttons = menuRef.current.querySelectorAll("button");
      buttons[focusedIndex]?.focus();
    }
  }, [focusedIndex]);

  return (
    <div className={`relative inline-block ${className}`} ref={ref}>
      <div
        onClick={() => setOpen(!open)}
        className="cursor-pointer inline-flex"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {trigger}
      </div>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          className={`absolute z-50 ${
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          } w-48 min-w-[12rem] ${
            align === "left" ? "left-0" : "right-0"
          } p-1.5 flex flex-col shadow-2xl border border-white/[0.1] bg-[#0c1017] backdrop-blur-xl rounded-xl animate-dropdown`}
        >
          {items.map((item, i) => (
            <button
              key={i}
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                if (!item.disabled) {
                  item.onClick();
                  setOpen(false);
                }
              }}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-left transition-colors outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                item.disabled
                  ? "opacity-40 cursor-not-allowed text-ink-500"
                  : item.danger
                  ? "text-red-400 hover:bg-red-500/10 focus:bg-red-500/10 hover:text-red-300"
                  : "text-ink-200 hover:bg-white/[0.06] focus:bg-white/[0.06] hover:text-white"
              }`}
            >
              {item.icon}
              <span className="truncate flex-1">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
