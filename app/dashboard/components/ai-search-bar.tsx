"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Sparkles } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { searchJson, searchTextError } from "@/lib/search-client";
import type { ScrapePrefill } from "./new-scrape-form";

interface AiSearchBarProps {
  onParsed: (prefill: ScrapePrefill) => void;
  // NEW: Callback to tell the parent if this search bar is active
  onActiveChange?: (isActive: boolean) => void;
  disabled?: boolean;
  onPendingChange?: (pending: boolean) => void;
}

export function AiSearchBar({ onParsed, onActiveChange, disabled = false, onPendingChange }: AiSearchBarProps) {
  const reduceMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [focused, setFocused] = useState(false);
  
  // NEW: Reference to the input so we can force it to drop focus after submitting
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef(false);
  const inputError = query.trim() ? searchTextError(query) : null;

  // NEW: Notify the parent whenever focus or text changes
  useEffect(() => {
    onActiveChange?.(focused || query.length > 0);
  }, [focused, query, onActiveChange]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim() || pendingRef.current || disabled) return;
    const validation = searchTextError(query);
    if (validation) { setError(validation + " Try restaurants in Islamabad."); return; }
    pendingRef.current = true;
    onPendingChange?.(true);

    setError(null);
    setIsPending(true);

    try {
      const { response: res, body } = await searchJson("/api/ai/parse-query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      }, 45_000);

      if (!res.ok) {
        setError(typeof body?.error === "string" ? body.error : "AI search is temporarily unavailable. Retry or use manual search.");
        return;
      }

      if (typeof body?.location !== "string" || typeof body?.keyword !== "string" || !body.location.trim() || !body.keyword.trim()) {
        setError(!body?.location && body?.keyword ? "Which city or area should we search? Try restaurants in Islamabad." : body?.location && !body?.keyword ? "What type of businesses should we search for? Try restaurants in Islamabad." : "Enter a business type and location, for example restaurants in Islamabad.");
        return;
      }
      const nextNonce = nonce + 1;
      setNonce(nextNonce);
      onParsed({
        location: body.location,
        keyword: body.keyword,
        nonce: nextNonce,
      });
      
      setQuery("");
      // NEW: Drop focus so the manual form reappears to show the loading ring
      inputRef.current?.blur();
      
    } catch {
      setError("Couldn’t reach AI search. Retry or use manual search.");
    } finally {
      pendingRef.current = false;
      onPendingChange?.(false);
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="coast-query-label" htmlFor="ai-location-query">Describe the businesses you want</label>
      <form onSubmit={handleSubmit} className="relative">
        <div
          className="pointer-events-none absolute -inset-px rounded-xl opacity-40 blur-sm transition-opacity duration-300"
          style={{
            background: "var(--gradient-signature)",
            opacity: focused ? 0.6 : 0.25,
          }}
        />
        <div className="relative flex min-w-0 items-center gap-1.5 rounded-xl border border-accent-violet/30 bg-background/80 p-1 sm:gap-2 sm:p-1.5 backdrop-blur-sm">
          <Sparkles className="ml-2 size-4 shrink-0 text-accent-violet" />
          <Input
            ref={inputRef} id="ai-location-query"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setError(null); }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Cafés in Lisbon"
            disabled={isPending || disabled}
            maxLength={200}
            aria-label="Business search query"
            aria-invalid={Boolean(inputError)}
            aria-describedby={error || inputError ? "ai-search-hint" : undefined}
            className="min-w-0 flex-1 border-0 bg-transparent px-1 text-base shadow-none focus-visible:ring-0 sm:px-3 sm:text-sm"
          />
          <motion.div whileHover={reduceMotion || isPending || !query.trim() ? undefined : { y: -2, scale: 1.025 }} whileTap={reduceMotion || isPending ? undefined : { scale: .94 }} transition={{ type: "spring", stiffness: 450, damping: 26 }} className="shrink-0">
            <Button type="submit" disabled={disabled || isPending || !query.trim() || Boolean(inputError)} className="h-9 shrink-0 gap-1 px-2 text-[11px] sm:gap-1.5 sm:px-3 sm:text-sm">
              <motion.span animate={isPending && !reduceMotion ? { rotate: 180 } : { rotate: 0 }} transition={{ duration: .55, repeat: isPending && !reduceMotion ? Infinity : 0, ease: "linear" }}><Sparkles className="size-3.5" /></motion.span>
              {isPending ? "Searching…" : "Search"}
            </Button>
          </motion.div>
        </div>
      </form>

      <AnimatePresence>
        {(error || inputError) && (
          <motion.p
            id="ai-search-hint"
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-1.5 px-1 text-xs text-destructive"
          >
            <AlertCircle className="size-3.5" />
            {error || inputError}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}