"use client";

import { safeExternalUrl } from "@/lib/security/urls";
import { motion, type Variants } from "framer-motion";
import { Mail, MapPin, Phone, Star, Tag, Check, ExternalLink, X } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LeadImage } from "@/components/ui/lead-image";
import { MapPreview } from "@/components/ui/map-preview";
import { FavoriteButton } from "@/components/ui/favorite-button";
import type { BusinessDTO } from "@/lib/types";
import { statusVariant } from "./business-table";

interface BusinessDrawerProps {
  business: BusinessDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Custom spring animation variants for the "pop-up" effect
const popContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.05 },
  },
};

const popItem: Variants = {
  hidden: { opacity: 0, scale: 0.94, y: 20 },
  show: { 
    opacity: 1, 
    scale: 1, 
    y: 0,
    transition: { type: "spring", damping: 22, stiffness: 350 } 
  },
};

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 py-3 border-b border-white/5 last:border-0">
      <div className="mt-1 flex size-8 items-center justify-center rounded-lg bg-white/5 border border-white/5 shadow-inner shrink-0">
        <Icon className="size-4 text-white/70" />
      </div>
      <div className="flex-1">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#C7CDD3]/50 mb-0.5">{label}</p>
        <div className="text-sm font-medium text-white">{children}</div>
      </div>
    </div>
  );
}

export function BusinessDrawer({
  business,
  open,
  onOpenChange,
}: BusinessDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent 
        side="right" 
        // FIXED COLOR: Deepened to #040812 to perfectly match the dark dashboard backdrop
        className="w-full overflow-y-auto sm:max-w-lg bg-[#040812]/95 backdrop-blur-3xl border-l border-white/5 shadow-[-20px_0_60px_rgba(0,0,0,0.8)] p-0 [&>button]:hidden"
      >
        {business && (
          <motion.div
            variants={popContainer}
            initial="hidden"
            animate="show"
            className="pb-10"
          >
            <motion.div
              variants={popItem}
              className="relative"
            >
              <div className="h-40 w-full overflow-hidden bg-black/60 sm:h-56">
                <button
                  onClick={() => onOpenChange(false)}
                  className="absolute left-6 top-6 z-50 flex size-10 items-center justify-center rounded-full bg-black/40 border border-white/20 text-white backdrop-blur-md transition-all hover:bg-white/20 hover:scale-105 shadow-lg"
                  aria-label="Close panel"
                >
                  <X className="size-5" />
                </button>

                <LeadImage
                  src={business.image}
                  alt={business.name}
                  category={business.category}
                  className="h-full w-full object-cover"
                  iconClassName="size-12 text-white/50"
                />
                <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#040812] to-transparent" />
              </div>
            </motion.div>

            <div className="relative z-10 -mt-7 px-4 sm:-mt-10 sm:px-8">
            <SheetHeader className="mb-6 text-left flex flex-row items-end justify-between gap-4">
  <motion.div variants={popItem} className="flex-1">
    <SheetTitle className="font-[var(--font-luxury)] text-xl font-bold sm:text-3xl text-white drop-shadow-md">
      {business.name}
    </SheetTitle>
    
    <div className="flex items-center gap-2 mt-2">
      <Badge variant="outline" className="border-white/20 bg-white/5 text-[#C7CDD3] font-medium tracking-wide">
        <Tag className="size-3 mr-1.5" />
        {business.category}
      </Badge>
      <SheetDescription className="text-sm text-[#C7CDD3]/80 m-0">
        {business.city}{business.state ? `, ${business.state}` : ""}
      </SheetDescription>
    </div>
    
  </motion.div>

  <motion.div variants={popItem} className="shrink-0 mb-1">
    <FavoriteButton
      businessId={business.id}
      initialFavorited={business.isFavorited}
      size="md"
      className="bg-white/10 border border-white/20 hover:bg-white/20 shadow-lg backdrop-blur-md"
    />
  </motion.div>
</SheetHeader>

              {(business.phone || business.email || business.website) && (
                <motion.div
                  variants={popItem}
                  className="flex flex-wrap gap-3 mb-8"
                >
                  {business.phone && (
                    <Button asChild size="sm" className="gap-2 bg-white text-[#040812] hover:bg-[#C7CDD3] rounded-lg font-bold shadow-[0_0_20px_rgba(255,255,255,0.1)] transition-all">
                      <a href={`tel:${business.phone}`}>
                        <Phone className="size-3.5" />
                        Call Target
                      </a>
                    </Button>
                  )}
                  {business.email && (
                    <Button
                      asChild
                      size="sm"
                      variant={business.phone ? "outline" : "default"}
                      className="gap-2 border-white/20 bg-white/5 text-white hover:bg-white/10 rounded-lg font-bold"
                    >
                      <a href={`mailto:${business.email}`}>
                        <Mail className="size-3.5" />
                        Email
                      </a>
                    </Button>
                  )}
                  {safeExternalUrl(business.website) && (
                    <Button asChild size="sm" variant="ghost" className="gap-2 text-[#C7CDD3] hover:text-white hover:bg-white/5 rounded-lg font-bold">
                      <a href={safeExternalUrl(business.website) ?? "#"} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="size-3.5" />
                        Website
                      </a>
                    </Button>
                  )}
                </motion.div>
              )}

              <div className="flex flex-col gap-8">
                {/* Business Details Module */}
                <motion.section variants={popItem} className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.02] p-5 shadow-inner">
                  <h3 className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#C7CDD3]/60 flex items-center gap-2">
                    <div className="h-px w-4 bg-white/20" />
                    Operational Data
                  </h3>

                  <DetailRow icon={MapPin} label="Address">
                    <span className="opacity-90">{business.address}</span>
                    <div className="mt-3 rounded-xl overflow-hidden border border-white/10 shadow-lg">
                      <MapPreview
                        latitude={business.latitude}
                        longitude={business.longitude}
                        address={`${business.address}, ${business.city}`}
                      />
                    </div>
                  </DetailRow>
                  
                  <DetailRow icon={Phone} label="Primary Phone">
                    <span className="opacity-90 tracking-wide">{business.phone ?? "—"}</span>
                  </DetailRow>
                  
                  <DetailRow icon={Mail} label="Corporate Email">
                    <span className="opacity-90">{business.email ?? "—"}</span>
                  </DetailRow>
                  
                  <DetailRow icon={Star} label="Reputation Score">
                    {business.rating ? (
                      <span className="flex items-center gap-2">
                        <span className="tabular-nums font-bold text-lg text-white">{business.rating.toFixed(1)}</span>
                        <Star className="size-4 fill-current text-yellow-500/80" />
                        <span className="text-xs text-[#C7CDD3]/50 font-normal">({business.reviewCount} verified reviews)</span>
                      </span>
                    ) : (
                      <span className="opacity-50">—</span>
                    )}
                  </DetailRow>

                  <div className="mt-4 flex items-center justify-between pt-4 border-t border-white/5">
                    <div className="flex items-center gap-2">
                      <Badge variant={statusVariant[business.status]} className="bg-white/10 text-white border-white/5 font-bold tracking-widest text-[9px] uppercase">
                        {business.status}
                      </Badge>
                    </div>
            
                  </div>
                </motion.section>

                {/* Enriched Contacts Module */}
                <motion.section variants={popItem} className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C7CDD3]/60 flex items-center gap-2">
                      <div className="h-px w-4 bg-white/20" />
                      Key Personnel ({business.enrichedContacts.length})
                    </h3>
                  </div>
                  
                  {business.enrichedContacts.length === 0 && (
                    <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-[#C7CDD3]/50">
                      <p className="text-sm font-medium">No personnel isolated.</p>
                    </div>
                  )}
                  
                  <div className="flex flex-col gap-3">
                    {business.enrichedContacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="group relative flex flex-col gap-3 rounded-xl border border-white/10 bg-gradient-to-br from-white/5 to-transparent p-5 transition-all hover:border-white/30 hover:bg-white/10"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="font-[var(--font-luxury)] text-lg font-bold text-white group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-[#C7CDD3] transition-all">
                              {contact.fullName}
                            </span>
                            <p className="text-xs font-medium text-[#C7CDD3]/70 mt-0.5 tracking-wide">
                              {contact.jobTitle ?? "Title Unknown"}
                            </p>
                          </div>
                          <Badge variant="outline" className="border-white/20 bg-white/5 text-white/80 text-[10px] uppercase tracking-wider font-bold">
                            {contact.seniority}
                          </Badge>
                        </div>

                        <div className="flex flex-col gap-2 mt-1">
                          <div className="flex items-center gap-2 text-sm text-[#C7CDD3]">
                            <div className="flex size-6 items-center justify-center rounded bg-white/5 border border-white/5">
                              <Mail className="size-3 text-white/50" />
                            </div>
                            {contact.email ? (
                              <a href={`mailto:${contact.email}`} className="hover:text-white transition-colors truncate">
                                {contact.email}
                              </a>
                            ) : (
                              <span className="opacity-30">—</span>
                            )}
                            {contact.emailVerified && (
                              <div className="ml-auto flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-full border border-emerald-400/20">
                                <Check className="size-2.5" strokeWidth={3} /> Verified
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-[#C7CDD3]">
                            <div className="flex size-6 items-center justify-center rounded bg-white/5 border border-white/5">
                              <Phone className="size-3 text-white/50" />
                            </div>
                            {contact.phone ? (
                              <a href={`tel:${contact.phone}`} className="hover:text-white transition-colors tracking-wide">
                                {contact.phone}
                              </a>
                            ) : (
                              <span className="opacity-30">—</span>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 pt-3 border-t border-white/10">
                          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#C7CDD3]/60">
                            <span>Match Confidence</span>
                            <span className="text-white tabular-nums">
                              {(contact.confidence * 100).toFixed(0)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5 border border-white/5">
                            <motion.div
                              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                              initial={{ width: 0 }}
                              animate={{ width: `${contact.confidence * 100}%` }}
                              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.section>

                {business.notes && (
                  <motion.section variants={popItem} className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
                    <h3 className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#C7CDD3]/60 flex items-center gap-2">
                      <div className="h-px w-4 bg-white/20" />
                      Intelligence Notes
                    </h3>
                    <p className="text-sm font-light leading-relaxed text-[#C7CDD3]/90 italic border-l-2 border-white/20 pl-3">
                      "{business.notes}"
                    </p>
                  </motion.section>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </SheetContent>
    </Sheet>
  );
}