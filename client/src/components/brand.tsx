import { cn } from "@/lib/utils";

/**
 * The DAYGRID mark: a champagne-gold four-point spark above the wordmark.
 * Drawn as SVG so it stays crisp at every size and needs no image asset.
 */
export function Spark({ className, size = 18 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 1.5l1.9 6.6L20.5 10l-6.6 1.9L12 18.5l-1.9-6.6L3.5 10l6.6-1.9z"
        fill="currentColor"
      />
      <path d="M12 18.5l1.1 3.9 3.9 1.1-3.9 1.1L12 28.5z" fill="currentColor" opacity="0.35" />
    </svg>
  );
}

export function Logo({
  size = "md",
  stacked = false,
  className,
}: {
  size?: "sm" | "md" | "lg";
  stacked?: boolean;
  className?: string;
}) {
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-[0.7rem]" : "text-base";
  const spark = size === "lg" ? 22 : size === "sm" ? 11 : 15;
  return (
    <span
      className={cn(
        "inline-flex select-none items-center",
        stacked ? "flex-col gap-1.5" : "gap-2",
        className,
      )}
    >
      <Spark size={spark} className="text-gold" />
      <span className={cn("dg-wordmark text-foreground", text)}>DAYGRID</span>
    </span>
  );
}

export function LogoLockup({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <Spark size={26} className="text-gold" />
      <span className="dg-wordmark text-2xl text-foreground">DAYGRID</span>
      <span className="text-[0.7rem] tracking-[0.18em] text-taupe uppercase">
        Your time. Beautifully organised.
      </span>
    </div>
  );
}
