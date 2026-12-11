import { ExternalLink, Globe } from "lucide-react";
import { safeExternalUrl } from "@/lib/security/urls";

export function LeadWebsite({ website, interactive = true }: { website: string | null; interactive?: boolean }) {
  const href = safeExternalUrl(website);
  const domain = href ? new URL(href).hostname : null;
  if (!href || !domain) return (
    <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      <Globe aria-hidden="true" className="size-3.5 shrink-0 opacity-60" />
      {website?.trim() ? "Website link unavailable" : "Website not listed"}
    </span>
  );
  return (
    <span className="flex min-w-0 items-center gap-2 text-xs">
      <Globe aria-hidden="true" className="lead-contact-icon size-3.5 shrink-0 text-accent-cyan" />
      {interactive ? (
        <a href={href} target="_blank" rel="noopener noreferrer" title={href} aria-label={`Open website ${domain} (new tab)`} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()} className="lead-web-link inline-flex min-w-0 items-center gap-1.5 text-accent-cyan underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2">
          <span className="min-w-0 break-all">{domain}</span><ExternalLink aria-hidden="true" className="size-3 shrink-0" />
        </a>
      ) : <span className="min-w-0 break-all">{domain}</span>}
    </span>
  );
}
