"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

export function LeadCopy({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; if (timer.current) clearTimeout(timer.current); };
  }, []);
  async function copy(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (timer.current) clearTimeout(timer.current);
    let next: "copied" | "failed";
    try { await navigator.clipboard.writeText(value); next = "copied"; }
    catch { next = "failed"; }
    if (!mounted.current) return;
    if (timer.current) clearTimeout(timer.current);
    setState(next);
    timer.current = setTimeout(() => setState("idle"), 1800);
  }
  return (
    <button type="button" onClick={copy} onKeyDown={event => event.stopPropagation()} aria-label={`Copy ${label}`} title={state === "failed" ? "Copy unavailable; select the text manually" : `Copy ${label}`} data-copied={state === "copied"} className="lead-copy-control relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent-cyan/10 hover:text-accent-cyan focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-cyan">
      {state === "copied" ? <Check aria-hidden="true" className="size-4 text-accent-cyan" /> : <Copy aria-hidden="true" className="size-3.5" />}
      <span role="status" className="sr-only">{state === "copied" ? `${label} copied` : state === "failed" ? "Copy failed. Select the text manually." : ""}</span>
      {state === "failed" && <span aria-hidden="true" className="absolute right-0 top-full z-10 whitespace-nowrap rounded bg-background px-2 py-1 text-[10px] text-foreground shadow">Copy failed</span>}
    </button>
  );
}
