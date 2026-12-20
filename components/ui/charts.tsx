"use client";

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export interface BarDatum {
  label: string;
  value: number;
  highlight?: boolean;
  /** Hide the x-axis label when bars are dense. */
  hideLabel?: boolean;
  /** Full label for the native hover tooltip. Defaults to label. */
  tooltip?: string;
}

export function BarChart({
  data,
  goal,
  formatValue = (value) => String(value),
  ariaLabel = "Bar chart",
  className,
}: {
  data: BarDatum[];
  goal?: number;
  formatValue?: (value: number) => string;
  ariaLabel?: string;
  className?: string;
}) {
  const maxValue = Math.max(1, ...data.map((d) => d.value), goal ?? 0);
  const goalPct = goal && goal > 0 ? Math.min(100, (goal / maxValue) * 100) : null;

  return (
    <div className={cn("w-full", className)}>
      <div className="flex gap-3">
        <div className="flex h-40 flex-col justify-between pb-4 text-right text-[10px] font-semibold tabular-nums text-muted">
          <span>{formatValue(maxValue)}</span>
          <span>{formatValue(maxValue / 2)}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-40" role="img" aria-label={ariaLabel}>
            <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line" />
            <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
            <div className="pointer-events-none absolute inset-x-0 bottom-4 border-t border-line" />
            {goalPct !== null && (
              <div
                className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-emerald-500/60"
                style={{ bottom: `calc(1rem + (100% - 1rem) * ${goalPct / 100})` }}
              >
                <span className="absolute -top-2 right-0 rounded-md bg-panel px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-500">
                  Goal
                </span>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 top-0 flex items-end gap-1.5 sm:gap-2.5">
              {data.map((item, index) => {
                const pct = item.value > 0 ? Math.max(3, (item.value / maxValue) * 100) : 0;
                return (
                  <div
                    key={`${item.label}-${index}`}
                    className="group relative flex h-full min-w-0 flex-1 items-end justify-center"
                    title={`${item.tooltip ?? item.label}: ${formatValue(item.value)}`}
                  >
                    <span className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-1 whitespace-nowrap rounded-lg border border-line bg-panel px-2 py-1 text-[10px] font-bold text-ink opacity-0 shadow-[var(--shadow-card)] transition-opacity group-hover:opacity-100">
                      {formatValue(item.value)}
                    </span>
                    <div
                      className={cn(
                        "chart-bar w-full max-w-[30px] rounded-t-[7px] transition-colors duration-200",
                        item.value === 0
                          ? "bg-chart-track"
                          : item.highlight
                            ? "bg-gradient-to-t from-[#7c6cf6] to-[#5b9dff] shadow-[0_0_20px_-4px_rgba(124,108,246,0.7)]"
                            : "bg-gradient-to-t from-[var(--accent)]/60 to-[var(--accent-2)]/60 group-hover:from-[var(--accent)] group-hover:to-[var(--accent-2)]",
                      )}
                      style={
                        {
                          "--h": `calc((100% - 1rem) * ${pct / 100})`,
                          animationDelay: `${index * 35}ms`,
                        } as CSSProperties
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-2 flex gap-1.5 sm:gap-2.5">
            {data.map((item, index) => (
              <span
                key={`${item.label}-label-${index}`}
                className={cn(
                  "min-w-0 flex-1 truncate text-center text-[10px] font-semibold sm:text-[11px]",
                  item.highlight ? "text-ink" : "text-muted",
                )}
              >
                {item.hideLabel ? "" : item.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProgressRing({
  value,
  size = 136,
  stroke = 10,
  children,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
  className?: string;
}) {
  const safe = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;

  return (
    <div
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${Math.round(safe)} percent complete`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8b7cf6" />
            <stop offset="100%" stopColor="#5b9dff" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--chart-track)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#ring-gradient)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
