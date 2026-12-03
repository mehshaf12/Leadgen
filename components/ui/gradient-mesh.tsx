import { cn } from "@/lib/utils";

/**
 * Ambient animated gradient blobs for hero/auth backgrounds.
 * Pure CSS (no JS animation cost) — safe to drop behind any section.
 * Render this as the first child of a `relative` parent with `overflow-hidden`.
 */
export function GradientMesh({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}
    >
      <div
        className="absolute top-[-10%] left-[-10%] h-[50%] w-[50%] rounded-full blur-3xl opacity-30 animate-float"
        style={{ background: "var(--accent-violet)" }}
      />
      <div
        className="absolute bottom-[-15%] right-[-5%] h-[55%] w-[55%] rounded-full blur-3xl opacity-25 animate-float"
        style={{ background: "var(--accent-cyan)", animationDelay: "-3s" }}
      />
      <div
        className="absolute top-[30%] right-[20%] h-[30%] w-[30%] rounded-full blur-3xl opacity-15 animate-float"
        style={{ background: "var(--accent-violet)", animationDelay: "-1.5s" }}
      />
    </div>
  );
}