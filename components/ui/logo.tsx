import Link from "next/link";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({
  href = "/",
  className,
  compact = false,
}: {
  href?: string;
  className?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Studyflow home">
      <span className="relative inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-[11px] bg-gradient-to-br from-[#8b7cf6] via-[#6f7dfb] to-[#4f9bff] text-white shadow-[0_8px_22px_-8px_rgba(124,108,246,0.9)] transition-transform duration-300 group-hover:scale-105">
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.4),transparent_55%)]" />
        <Sparkles className="relative h-[18px] w-[18px]" strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="text-[19px] font-extrabold tracking-[-0.03em] text-ink">
          studyflow<span className="text-accent">.</span>
        </span>
      )}
    </Link>
  );
}
