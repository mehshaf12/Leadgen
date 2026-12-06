import { Phone, PhoneOff } from "lucide-react";
import { dialablePhone } from "@/lib/lead-presentation";

export function LeadPhone({ phone, interactive = true }: { phone: string | null; interactive?: boolean }) {
  const display = phone?.trim();
  const href = dialablePhone(display);
  if (!display) return <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"><PhoneOff aria-hidden="true" className="size-3.5 shrink-0" />Phone number not listed</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-xs tabular-nums">
      <Phone aria-hidden="true" className="size-3.5 shrink-0 text-accent-cyan" />
      {interactive && href ? (
        <a href={href} aria-label={`Call ${display}`} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()} className="min-w-0 break-all text-accent-cyan underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2">
          {display}
        </a>
      ) : <span className="min-w-0 break-all">{display}</span>}
    </span>
  );
}
