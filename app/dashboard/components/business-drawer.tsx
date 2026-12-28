"use client";

import { safeExternalUrl } from "@/lib/security/urls";
import { dialablePhone } from "@/lib/lead-presentation";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { Mail, MapPin, Phone, Star, Check, ExternalLink, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LeadImage } from "@/components/ui/lead-image";
import { MapPreview } from "@/components/ui/map-preview";
import { FavoriteButton } from "@/components/ui/favorite-button";
import type { BusinessDTO } from "@/lib/types";
import { statusVariant } from "./business-table";
import { LeadPhone } from "./lead-phone";
import { LeadWebsite } from "./lead-website";
import { OpenerComposer } from "@/components/chat/opener-composer";
import { LeadCopy } from "./lead-copy";

interface BusinessDrawerProps {
  business: BusinessDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const containerVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.065, delayChildren: 0.025 } },
};
const popItem: Variants = {
  hidden: { opacity: 0, scale: 0.97, y: 24 },
  show: { opacity: 1, scale: 1, y: 0, transition: { type: "spring", damping: 24, stiffness: 310 } },
};

export function BusinessDrawer({ business, open, onOpenChange }: BusinessDrawerProps) {
  const reduced = useReducedMotion();
  const itemVariants = reduced ? undefined : popItem;
  const phone = business?.phone?.trim();
  const tel = dialablePhone(phone);
  const website = safeExternalUrl(business?.website);
  const email = business?.email?.trim();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="lead-profile-sheet w-full overflow-hidden bg-[#070E1C] border-l border-white/10 p-0 shadow-[-20px_0_60px_rgba(0,0,0,.65)] sm:max-w-lg [&>button]:hidden">
        {business && (
          <div className="flex h-full min-h-0 flex-col">
            <div className="lead-profile-topbar flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
              <span className="text-sm font-medium text-foreground">Lead details</span>
              <div className="flex items-center gap-2">
                <FavoriteButton key={business.id} businessId={business.id} initialFavorited={business.isFavorited} size="md" className="border border-white/15 bg-white/5" />
                <button type="button" onClick={() => onOpenChange(false)} className="lead-profile-close flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-cyan" aria-label="Close panel"><X className="size-5" /></button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <motion.div key={business.id} variants={reduced ? undefined : containerVariants} initial={reduced ? false : "hidden"} animate="show" className="flex min-w-0 flex-col gap-5 px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
                <motion.section variants={itemVariants} className="lead-profile-identity relative isolate overflow-hidden rounded-2xl border border-white/10 bg-[#101D31]">
                  <div className="relative h-36 overflow-hidden sm:h-44">
                    <LeadImage src={business.image} alt={business.name} category={business.category} className="lead-profile-photo h-full w-full object-cover" iconClassName="size-12 text-white/60" />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101D31] via-[#101D31]/20 to-transparent" />
                  </div>
                  <SheetHeader className="relative -mt-4 min-w-0 space-y-2 px-5 pb-5 text-left">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 break-words text-xs text-muted-foreground">{business.category}</span>
                      <Badge variant={statusVariant[business.status]}>{business.status}</Badge>
                    </div>
                    <SheetTitle className="break-words font-display text-2xl font-semibold leading-tight text-white sm:text-3xl">{business.name}</SheetTitle>
                    <SheetDescription className="flex min-w-0 items-center gap-1.5 break-words text-sm text-muted-foreground"><MapPin className="size-4 shrink-0" />{business.city}{business.state ? `, ${business.state}` : ""}{business.country ? ` · ${business.country}` : ""}</SheetDescription>
                    {business.rating ? <div className="flex flex-wrap items-center gap-2 text-sm"><Star className="size-4 fill-current text-accent-violet" /><span className="font-semibold tabular-nums">{business.rating.toFixed(1)}</span><span className="text-xs text-muted-foreground">{business.reviewCount} reviews</span></div> : <p className="text-xs text-muted-foreground">Rating not listed</p>}
                  </SheetHeader>
                </motion.section>
                {open && <OpenerComposer key={business.id} lead={business} />}
                <motion.section variants={itemVariants} className="lead-profile-module min-w-0 rounded-2xl border border-white/10 bg-[#0C1728] p-4 sm:p-5">
                  <h3 className="mb-4 font-display text-base font-semibold text-white">Contact information</h3>
                  <div className="lead-profile-contact flex min-w-0 items-center gap-2 rounded-xl border border-accent-cyan/20 bg-accent-cyan/5 p-3">
                    <div className="min-w-0 flex-1"><p className="mb-1 text-xs text-muted-foreground">Phone number</p><div className="lead-profile-value"><LeadPhone phone={business.phone} /></div></div>
                    {phone && <LeadCopy key={`${business.id}-phone`} value={phone} label="phone number" />}
                  </div>
                  <div className="lead-profile-contact mt-2 flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.025] p-3">
                    <div className="min-w-0 flex-1"><p className="mb-1 text-xs text-muted-foreground">Website</p><div className="lead-profile-value"><LeadWebsite website={business.website} /></div></div>
                    {website && <LeadCopy key={`${business.id}-website`} value={website} label="website URL" />}
                  </div>
                  <div className="lead-profile-contact mt-2 flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.025] p-3">
                    <div className="min-w-0 flex-1"><p className="mb-1 text-xs text-muted-foreground">Email address</p><div className="flex min-w-0 items-center gap-2 text-sm"><Mail className="size-3.5 shrink-0 text-muted-foreground" />{email ? <a href={`mailto:${email}`} className="min-w-0 break-all text-accent-cyan hover:underline">{email}</a> : <span className="text-muted-foreground">Email address not listed</span>}</div></div>
                    {email && <LeadCopy key={`${business.id}-email`} value={email} label="email address" />}
                  </div>
                  {(tel || website) && <div className="mt-4 flex flex-wrap gap-2">
                    {tel && <Button asChild className="lead-primary-action min-w-0 flex-1 rounded-xl bg-accent-cyan text-[#070E1C] hover:bg-accent-cyan/90"><a href={tel}><Phone />Call business</a></Button>}
                    {website && <Button asChild variant="outline" className="lead-secondary-action min-w-0 flex-1 rounded-xl border-white/15 bg-white/5 text-white hover:bg-white/10"><a href={website} target="_blank" rel="noopener noreferrer"><ExternalLink />Visit website</a></Button>}
                  </div>}
                </motion.section>
                <motion.section variants={itemVariants} className="lead-profile-module min-w-0 rounded-2xl border border-white/10 bg-[#0C1728] p-4 sm:p-5">
                  <h3 className="mb-3 font-display text-base font-semibold text-white">Location</h3>
                  <div className="flex min-w-0 items-center gap-2"><MapPin className="size-4 shrink-0 text-accent-cyan" /><p className="min-w-0 flex-1 break-words text-sm text-foreground">{business.address?.trim() || "Address not listed"}</p>{business.address?.trim() && <LeadCopy key={`${business.id}-address`} value={business.address} label="address" />}</div>
                  <MapPreview latitude={business.latitude} longitude={business.longitude} address={`${business.address}, ${business.city}`} />
                </motion.section>
                {/* Enriched Contacts Module */}
                <motion.section variants={itemVariants} className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#D6E2F2]/90 flex items-center gap-2">
                      Contacts ({business.enrichedContacts.length})
                    </h3>
                  </div>

                  {business.enrichedContacts.length === 0 && (
                    <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-[#D6E2F2]/50">
                      <p className="text-sm font-medium">No contacts available.</p>
                    </div>
                  )}

                  <div className="flex flex-col gap-3">
                    {business.enrichedContacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="lead-enriched-card group relative min-w-0 flex flex-col gap-3 rounded-xl border border-white/10 bg-gradient-to-br from-white/5 to-transparent p-5 transition-all hover:border-white/30 hover:bg-white/10"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="font-[var(--font-luxury)] text-lg font-bold text-white group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-[#D6E2F2] transition-all">
                              {contact.fullName}
                            </span>
                            <p className="text-xs font-medium text-[#D6E2F2]/70 mt-0.5 tracking-wide">
                              {contact.jobTitle ?? "Title not listed"}
                            </p>
                          </div>
                          <Badge variant="outline" className="border-white/20 bg-white/5 text-white/80 text-[10px] uppercase tracking-wider font-bold">
                            {contact.seniority}
                          </Badge>
                        </div>

                        <div className="flex flex-col gap-2 mt-1">
                          <div className="flex items-center gap-2 text-sm text-[#D6E2F2]">
                            <div className="flex size-6 items-center justify-center rounded bg-white/5 border border-white/5">
                              <Mail className="size-3 text-white/50" />
                            </div>
                            {contact.email ? (
                              <a href={`mailto:${contact.email}`} className="min-w-0 break-all hover:text-white transition-colors">
                                {contact.email}
                              </a>
                            ) : (
                              <span className="min-w-0 break-all opacity-60">Not listed</span>
                            )}
                            {contact.emailVerified && (
                              <div className="ml-auto flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-full border border-emerald-400/20">
                                <Check className="size-2.5" strokeWidth={3} /> Verified
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-[#D6E2F2]">
                            <div className="flex size-6 items-center justify-center rounded bg-white/5 border border-white/5">
                              <Phone className="size-3 text-white/50" />
                            </div>
                            {dialablePhone(contact.phone) ? (
                              <a href={dialablePhone(contact.phone) ?? undefined} className="min-w-0 break-all hover:text-white transition-colors tracking-wide">
                                {contact.phone}
                              </a>
                            ) : (
                              <span className="min-w-0 break-all opacity-60">{contact.phone?.trim() || "Phone number not listed"}</span>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 pt-3 border-t border-white/10">
                          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#D6E2F2]/60">
                            <span>Match Confidence</span>
                            <span className="text-white tabular-nums">
                              {(contact.confidence * 100).toFixed(0)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5 border border-white/5">
                            <motion.div
                              className="h-full rounded-full bg-gradient-to-r from-lime-500 to-lime-400 shadow-[0_0_10px_rgba(88,212,255,0.5)]"
                              initial={reduced ? false : { scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              style={{ width: `${Math.max(0, Math.min(100, contact.confidence * 100))}%`, transformOrigin: "left" }}
                              transition={{ duration: reduced ? 0 : 0.65, ease: [0.16, 1, 0.3, 1] }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.section>

                {business.notes && (
                  <motion.section variants={itemVariants} className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
                    <h3 className="mb-2 text-sm font-semibold text-[#D6E2F2]/90 flex items-center gap-2">
                      Notes
                    </h3>
                    <p className="text-sm font-light leading-relaxed text-[#D6E2F2]/90 italic border-l-2 border-white/20 pl-3">
                      "{business.notes}"
                    </p>
                  </motion.section>
                )}

              </motion.div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
