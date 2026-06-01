"use client";

import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import type React from "react";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={clsx(
        "min-w-0 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900",
        props.className,
      )}
    />
  );
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={clsx(
        "min-h-28 min-w-0 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none focus:border-slate-900",
        props.className,
      )}
    />
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1 block text-[11px] font-semibold text-slate-500">
        {label}
      </label>
      {children}
    </div>
  );
}

export function PanelHeading({
  icon: Icon,
  title,
}: {
  icon: LucideIcon;
  title: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-4 w-4 text-slate-700" />
      <h3 className="text-sm font-bold text-slate-950">{title}</h3>
    </div>
  );
}

export function ComboInput({
  value,
  options,
  onValueChange,
  placeholder,
  layout = "inline",
}: {
  value: string;
  options: Array<string | { value: string; label: string }>;
  onValueChange: (value: string) => void;
  placeholder?: string;
  layout?: "inline" | "stacked";
}) {
  const normalized = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  const selected = normalized.some((option) => option.value === value)
    ? value
    : "";

  return (
    <div
      className={clsx(
        "flex w-full min-w-0 overflow-hidden rounded-md border border-slate-200 bg-white focus-within:border-slate-900",
        layout === "stacked" && "flex-col",
      )}
    >
      <input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onValueChange(event.target.value)}
        className="min-w-0 flex-1 border-0 bg-white px-3 py-2 text-sm text-slate-900 outline-none"
      />
      <select
        value={selected}
        onChange={(event) => {
          if (event.target.value) {
            onValueChange(event.target.value);
          }
        }}
        className={clsx(
          "min-w-0 shrink-0 truncate bg-slate-50 px-2 py-2 text-xs font-semibold text-slate-600 outline-none hover:bg-slate-100",
          layout === "stacked"
            ? "w-full border-t border-slate-200"
            : "border-l border-slate-200",
        )}
      >
        <option value="">选择</option>
        {normalized.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
