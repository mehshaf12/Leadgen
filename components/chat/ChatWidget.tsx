"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { fetchSavedTurn, hasSavedTurn } from "@/lib/chat/recovery";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUp, ArrowUpRight, ChevronDown, Check, CheckCircle2, ExternalLink, Globe2, Loader2, MapPin, Phone, RotateCcw, ShieldCheck, Sparkles, Star, X, Zap, Plus, LayoutDashboard, Heart, BarChart3, UserRound, Search, ListFilter } from "lucide-react";

type Lead = { id: string; name: string; category: string; city: string; rating: number | null; phone: string | null; website: string | null };
type Proposal = { id: string; keyword: string; location: string; count: number; remaining: number; expiresAt: string };
type JobInfo = { status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED"; resultCount: number; stale: boolean };
type Message = { id: string; requestId?: string; serverId?: string; statusText?: string; role: "assistant" | "user"; text: string; results?: Lead[]; total?: number; proposal?: Proposal; jobId?: string; job?: JobInfo; error?: string };
const initial: Message[] = [{ id: "welcome", role: "assistant", text: "Hi! I'm your LeadGen assistant. Ask me about saved leads, usage, insights, or start a scrape (1–10 leads)." }];
const id = () => crypto.randomUUID();

const QUICK_ACTION_GROUPS = [
  
  { label:"Saved leads", actions:[
    { label:"Show saved leads",icon:Search,action:"show_leads",prompt:"Show my saved leads." },
    { label:"Without websites",icon:Globe2,action:"no_website",prompt:"Show saved leads without websites." },
    { label:"Highest rated",icon:Star,action:"top_rated",prompt:"Show my highest-rated saved leads." },
    { label:"Best to contact",icon:Zap,action:"prioritize",prompt:"Prioritize my saved leads." },
    { label:"My favorites",icon:Heart,action:"favorites",prompt:"Show leads in my favorites." },
  ]},
  { label:"Insights & actions",actions:[
    { label:"Check usage",icon:ShieldCheck,action:"usage",prompt:"How many leads remain?" },
    { label:"Analyze leads",icon:BarChart3,action:"stats",prompt:"Analyze my saved leads." },
    { label:"Filter by city",icon:MapPin,action:"choose_city",prompt:"Help me search saved leads by city." },
    { label:"Prepare scrape",icon:Sparkles,action:"prepare_scrape",prompt:"Help me prepare a new scrape." },
    { label:"App help",icon:ListFilter,action:"help",prompt:"What can you do in LeadGen?" },
  ]},
  { label: "Navigate", actions: [
    { label:"Dashboard",icon:LayoutDashboard,action:"nav_dashboard",prompt:"Take me to Dashboard." },
    { label:"Favorites",icon:Heart,action:"nav_favorites",prompt:"Take me to Favorites." },
    { label:"Insights",icon:BarChart3,action:"nav_insights",prompt:"Open Insights." },
    { label:"Account",icon:UserRound,action:"nav_account",prompt:"Open Account." },
  ]},
] as const;



function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" width={small ? 22 : 29} height={small ? 22 : 29} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="leadgen-orbit-gradient" x1="5" y1="6" x2="42" y2="43" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" /><stop offset=".48" stopColor="#B5F2FF" /><stop offset="1" stopColor="#60B3EE" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="15.5" stroke="url(#leadgen-orbit-gradient)" strokeWidth="1.65" strokeDasharray="74 23" strokeLinecap="round" transform="rotate(-39 24 24)" />
      <circle cx="24" cy="24" r="10" stroke="url(#leadgen-orbit-gradient)" strokeOpacity=".7" strokeWidth="1.55" strokeDasharray="45 18" strokeLinecap="round" transform="rotate(122 24 24)" />
      <path d="M24 15.5 26.6 21.4 32.5 24 26.6 26.6 24 32.5 21.4 26.6 15.5 24 21.4 21.4 24 15.5Z" fill="url(#leadgen-orbit-gradient)" />
      <circle cx="38" cy="11" r="2.5" fill="#4FABE9" /><circle cx="10" cy="37" r="1.5" fill="#E8D4AB" />
    </svg>
  );
}

export function ChatWidget() {
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [quickActionsVisible, setQuickActionsVisible] = useState(true);
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(initial);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState<{id:string;updatedAt:string}[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const previousPath = useRef(pathname);
  const refreshedJobsRef = useRef<Set<string>>(new Set());
  const panelRef = useRef<HTMLDivElement>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  const loadHistory = useCallback(async (requestedId?:string) => {
    setHistoryLoading(true);
    try {
      const res=await fetch(`/api/chat/conversations${requestedId?`?id=${encodeURIComponent(requestedId)}`:""}`,{cache:"no-store"});
      if (res.status===401) {router.push("/login");throw new Error("Your session expired.");}
      if (!res.ok) throw new Error("Unable to load saved chats.");
      const data=await res.json();
      setConversationId(data.conversationId??null);
      setConversations(data.conversations??[]);
      setMessages(data.messages?.length?data.messages:initial);
    } catch(error) {console.error("[chat] history",error);setMessages(initial);}
    finally {setHistoryLoading(false);}
  },[router]);
  useEffect(()=>{void loadHistory();},[loadHistory]);
  const newChat = useCallback(async()=>{
    if(loading)return;
    try {
      const res=await fetch("/api/chat/conversations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({newChat:true})});
      if(!res.ok)throw new Error("New conversation failed.");
      const data=await res.json();
      setConversationId(data.conversationId);setMessages(initial);
      setQuickActionsVisible(true);setHistoryOpen(false);setActionMenuOpen(false);
      await loadHistory(data.conversationId);
    }catch(error){console.error("[chat] new conversation",error);}
  },[loading,loadHistory]);
  useEffect(() => {
    if (previousPath.current !== pathname) {
      setActionMenuOpen(false);
      previousPath.current = pathname;
      setOpen(false);
    }
  }, [pathname]);
  useEffect(() => { if (open) { inputRef.current?.focus(); bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); } }, [open]);
  useEffect(() => { if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, open]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (actionMenuOpen) { e.preventDefault(); setActionMenuOpen(false); }
        else setOpen(false);
      }
      if (e.key === "Tab" && panelRef.current) {
        const controls = [...panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),textarea:not([disabled]),a[href]')];
        if (!controls.length) return;
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, actionMenuOpen]);
  useEffect(() => {
    if (!actionMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(event.target as Node)) setActionMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [actionMenuOpen]);
  useEffect(() => () => abortRef.current?.abort(), []);

  // Poll actual scrape-job state. A 202 from confirmation is NOT a completed scrape.
  const trackedJobs = messages.map(m => `${m.jobId || ""}:${m.job?.status || ""}:${m.job?.stale || false}`).join("|");
  useEffect(() => {
    const active = messages.filter(m => m.jobId && !m.job?.stale && m.job?.status !== "COMPLETED" && m.job?.status !== "FAILED");
    if (!active.length) return;
    let cancelled = false;
    let running = false;
    const poll = async () => {
      if (running || cancelled) return;
      running = true;
      try {
        for (const m of active) {
          const res = await fetch(`/api/chat/job-status?jobId=${encodeURIComponent(m.jobId!)}`, { cache: "no-store" });
          if (!res.ok) continue;
          const json = await res.json();
          const info = json.jobs?.[0];
          if (!cancelled && info) {
            setMessages(prev => prev.map(item => item.id === m.id ? { ...item, job: { status: info.status, resultCount: info.resultCount, stale: info.stale } } : item));
            // Refresh loaded dashboard businesses and statistics exactly once
            // for each completed chat scrape. Never create another scrape here.
            if (info.status === "COMPLETED" && !refreshedJobsRef.current.has(m.jobId!)) {
              refreshedJobsRef.current.add(m.jobId!);
              window.dispatchEvent(new CustomEvent("leadgen:scrape-completed", { detail: { jobId: m.jobId } }));
            }
          }
        }
      } catch (error) { console.warn("[chat] could not poll scrape status", error); }
      finally { running = false; }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 5000);
    return () => { cancelled = true; window.clearInterval(timer); };
  // Only restart polling when job IDs or terminal statuses change, not on every new message.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackedJobs]);

  const confirm = useCallback(async (proposal: Proposal, localMessageId: string, serverMessageId: string) => {
    if (confirming) return;
    setConfirming(proposal.id);
    try {
      const response = await fetch("/api/chat/confirm-scrape", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ proposalId: proposal.id, messageId: serverMessageId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Scrape confirmation failed.");
      setMessages(m => m.map(x => x.id === localMessageId ? { ...x, jobId: data.jobId, job: { status: "PENDING", resultCount: 0, stale: false }, error: undefined } : x));
    } catch (e) {
      setMessages(m => m.map(x => x.id === localMessageId ? { ...x, error: e instanceof Error ? e.message : "Failed to confirm." } : x));
    } finally { setConfirming(null); }
  }, [confirming]);

  const send = useCallback(async (override?: string, action?: string) => {
    const text = (override ?? input).trim();
    if (!text || loading || historyLoading || text.length > 3000) return;
    const userMessage: Message = { id: id(), role: "user", text };
    const assistantId = id();
    const requestId = id();
    let admittedId = conversationId;
    let recoverable = true;
    let serverError: string | undefined;
    const next = [...messages, userMessage].slice(-18);
    setMessages([...next, { id: assistantId, role: "assistant", text: "" }]);
    setInput(""); setQuickActionsVisible(false); setActionMenuOpen(false); setLoading(true);
    const controller = new AbortController(); abortRef.current = controller;
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({message:text,conversationId,requestId, ...(action?{action}:{})}), signal: controller.signal });
      if (!response.ok) {
        recoverable = response.status >= 500;
        const data = await response.json().catch(() => ({}));
        if (response.status === 401 || response.status === 403) {
          setOpen(false);
          if (response.status === 401) router.push("/login");
        }
        throw new Error(data.error || "Chat is temporarily unavailable.");
      }
      if (!response.body) throw new Error("No response stream received.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let receivedText = false;
      let malformedEvent = false;
      const applyEvent = (evt: { type: string; data: any }) => {
        if (evt.type === "conversation") {
          if(evt.data.conversationId) {admittedId=evt.data.conversationId;setConversationId(evt.data.conversationId);}
          if(evt.data.userMessageId)setMessages(prev=>prev.map(m=>m.id===userMessage.id?{...m,serverId:evt.data.userMessageId}:m));
          if(evt.data.assistantMessageId)setMessages(prev=>prev.map(m=>m.id===assistantId?{...m,serverId:evt.data.assistantMessageId}:m));
        }
        if (evt.type === "status") setMessages(prev => prev.map(m => m.id === assistantId ? {...m,statusText:String(evt.data)} : m));
        if (evt.type === "withdrawn" && Array.isArray(evt.data)) setMessages(prev => prev.map(m => m.proposal && evt.data.includes(m.proposal.id) ? {...m,proposal:undefined} : m));
        if (evt.type === "text") { receivedText = typeof evt.data === "string" && evt.data.trim().length > 0; setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, text: m.text + String(evt.data) } : m)); }
        if (evt.type === "error") serverError=String(evt.data);
        if (evt.type === "tool") {
          const data = evt.data;
          if (data.navigation && typeof data.navigation === "string") {
            const allowed = ["/dashboard", "/dashboard/favorites", "/dashboard/insights", "/dashboard/account"];
            if (allowed.includes(data.navigation)) {
              setOpen(false);
              router.push(data.navigation);
            }
          }
          if (data.proposal?.id) setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, proposal: data.proposal } : m));
          if (Array.isArray(data.result?.items)) setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, results: data.result.items.slice(0, 5), total: data.result.total } : m));
          if (data.error) setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, error: data.error } : m));
        }
      };
      let completed = false;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let index;
        while ((index = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, index).trim(); buffer = buffer.slice(index + 1);
          if (line) { try { const parsed = JSON.parse(line); if (parsed.type === "done") completed = true; applyEvent(parsed); } catch { malformedEvent = true; } }
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        const last=JSON.parse(buffer.trim());
        if (last.type === "done") completed=true;
        applyEvent(last);
      }
      if (serverError) throw new Error(serverError);
      if ((!completed || !receivedText || malformedEvent) && !controller.signal.aborted) throw new Error("Connection interrupted.");
    } catch (e) {
      if (recoverable && !controller.signal.aborted) {
        setMessages(prev=>prev.map(m=>m.id===assistantId?{...m,statusText:"Checking for your saved reply…"}:m));
        // Read-only recovery. Never resend the original POST or confirm a scrape.
        for (const delay of [0, 450, 1100]) {
          if (delay) await new Promise(resolve=>setTimeout(resolve,delay));
          if (controller.signal.aborted) break;
          try {
            const params=new URLSearchParams({requestId,...(admittedId?{id:admittedId}:{})});
            const response=await fetchSavedTurn(`/api/chat/conversations?${params}`,controller.signal);
            if (response.status===401 || response.status===403) break;
            if (!response.ok) continue;
            const saved=await response.json();
            const history:Message[]=Array.isArray(saved.messages)?saved.messages:[];
            if (!saved.conversationId || !hasSavedTurn(history, requestId)) continue;
            setConversationId(saved.conversationId);setConversations(saved.conversations??[]);setMessages(history);
            return;
          } catch { /* bounded read-only recovery; no replay */ }
        }
      }
      if (controller.signal.aborted) {
        setMessages(prev=>prev.map(m=>m.id===assistantId?{...m,error:"Connection interrupted. Check History for your saved reply.",statusText:undefined}:m));
        return;
      }
      const message = !recoverable || serverError?.includes("quota") ? (e instanceof Error?e.message:"Chat is temporarily unavailable.") : "I couldn't retrieve a saved reply. Check History before trying again. No scrape is started by a chat message alone.";
      setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, error: message, statusText: undefined } : m));
    } finally { setLoading(false); if (abortRef.current === controller) abortRef.current = null; }
  }, [input, loading, historyLoading, messages, router, conversationId]);

  const userCount = messages.filter(m => m.role === "user").length;
  const showSuggestions = quickActionsVisible && userCount === 0;
  const simpleTransition = reduceMotion ? { duration: 0 } : { type: "spring" as const, damping: 28, stiffness: 340, mass: 0.85 };

  return (
    <div className="pointer-events-none fixed inset-0 z-[70]" aria-label="LeadGen AI assistant">
      <AnimatePresence mode="sync">
        {open && (
          <motion.div
            key="chat-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="false"
            aria-label="LeadGen AI chat"
            initial={reduceMotion ? false : { opacity: 0, y: 22, scale: 0.93, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.94, filter: "blur(6px)" }}
            transition={simpleTransition}
            style={{ transformOrigin: "bottom right" }}
            className="midnight-chat-panel pointer-events-auto absolute inset-x-2 bottom-3 flex h-[min(68dvh,560px)] flex-col overflow-hidden rounded-[24px] border border-white/[.13] bg-[#071721]/95 text-slate-100 shadow-[0_35px_105px_rgba(0,0,0,.8),0_0_65px_rgba(53,156,219,.14)] backdrop-blur-[35px] sm:inset-x-auto sm:bottom-24 sm:right-6 sm:h-[min(720px,calc(100dvh-125px))] sm:w-[440px] sm:rounded-[28px]"
          >
            {/* Luminous top edge and depth lighting */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-8 top-0 z-20 h-px bg-gradient-to-r from-transparent via-cyan-300/90 to-cyan-300/80" />
            <div aria-hidden="true" className="pointer-events-none absolute -top-40 -left-20 h-72 w-72 rounded-full bg-cyan-600/10 blur-[90px]" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-20 h-72 w-72 rounded-full bg-cyan-500/[.07] blur-[90px]" />

            <header className="relative z-10 flex shrink-0 items-center gap-2 border-b border-white/[.07] bg-gradient-to-r from-[#0D2932]/90 via-[#0C202B]/90 to-[#102B35]/80 px-3 py-2.5 sm:gap-3 sm:px-5 sm:py-4">
              <motion.div whileHover={reduceMotion ? {} : { rotate: 12, scale: 1.06 }} transition={simpleTransition} className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] border border-cyan-300/20 bg-gradient-to-br from-cyan-500/20 via-[#12293A] to-cyan-500/15 shadow-[inset_0_1px_0_rgba(255,255,255,.12),0_0_30px_rgba(75,158,212,.17)]">
                <BrandMark />
              </motion.div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-[15px] font-semibold tracking-[-.025em] text-white">LeadGen <span className="bg-gradient-to-r from-emerald-100 via-cyan-200 to-cyan-200 bg-clip-text text-transparent">AI</span></h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/15 bg-emerald-400/[.065] px-2 py-[3px] text-[10px] font-medium text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,156,211,.7)]" /> Ready</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">Your workspace intelligence</p>
              </div>
              <div className="flex items-center gap-0.5">
                <button type="button" disabled={loading} onClick={()=>setHistoryOpen(v=>!v)} aria-label="Conversation history" title="Conversation history" className="rounded-xl p-2 text-slate-400 hover:text-white"><span className="text-[11px]">History</span></button>
                <button type="button" onClick={() => setOpen(false)} aria-label="Minimize chatbot" title="Minimize" className="rounded-xl p-2.5 text-slate-400 transition-colors hover:bg-white/[.08] hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-400"><ChevronDown size={18} /></button>
                <button type="button" disabled={loading || historyLoading} onClick={() => { abortRef.current?.abort(); void newChat(); }} aria-label="New conversation" title="New conversation" className="rounded-xl p-2.5 text-slate-400 transition-colors hover:bg-white/[.08] hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-400"><RotateCcw size={16}/></button>
              </div>
            </header>

            {historyOpen && <div className="relative z-20 max-h-36 shrink-0 overflow-y-auto border-b border-cyan-400/15 bg-[#0E2831] p-3">
              <p className="mb-2 text-[11px] text-slate-300">Previous conversations</p>
              {conversations.map((c,i)=><button key={c.id} type="button" disabled={loading} onClick={()=>{void loadHistory(c.id);setHistoryOpen(false)}} className="mb-1 block w-full rounded-lg border border-white/10 px-3 py-2 text-left text-[11px] text-slate-200 hover:bg-white/10">Conversation {i+1} · {new Date(c.updatedAt).toLocaleDateString()}</button>)}
              {!conversations.length&&<p className="text-[11px] text-slate-400">No previous conversations.</p>}
            </div>}
            <div className="relative z-10 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pb-3 pt-3 sm:space-y-5 sm:px-4 sm:pb-5 sm:pt-5 [scrollbar-color:rgba(86,160,205,.32)_transparent] [scrollbar-width:thin] sm:px-5" aria-live="polite" aria-relevant="additions text">
              {showSuggestions && (
                <motion.div initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35 }} className="mb-6 space-y-3">
                  <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/15 bg-cyan-400/[.07] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.16em] text-cyan-200/90"><Sparkles size={11}/> Your AI workspace</div>
                  <p className="text-[12px] leading-relaxed text-slate-400">Find opportunities in your saved leads, understand your data, and start controlled scrapes.</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { icon: Star, title: "Best opportunities", query: "Show my best saved leads to contact" },
                      { icon: Zap, title: "Check usage", query: "How many leads do I have remaining?" },
                      { icon: MapPin, title: "Find leads", query: "Show me my saved leads in Lahore" },
                      { icon: Sparkles, title: "How it works", query: "What can you help me do in LeadGen?" },
                    ].map((action, i) => <motion.button key={action.title} type="button" disabled={loading} whileHover={reduceMotion ? {} : { y: -4, scale: 1.035 }} whileTap={reduceMotion ? {} : { scale: .98 }} onClick={() => { void send(action.query); }} className="group flex min-h-[56px] flex-col items-start gap-2 rounded-xl border border-white/[.08] bg-white/[.035] p-2.5 text-left transition-colors hover:border-cyan-300/30 hover:bg-cyan-400/[.07] focus-visible:outline-2 focus-visible:outline-cyan-400" style={{ animationDelay: `${i * 70}ms` }}>
                      <action.icon size={16} className="text-cyan-300 transition-colors group-hover:text-cyan-200" />
                      <span className="text-[11px] font-medium text-slate-200">{action.title}</span>
                    </motion.button>)}
                  </div>
                </motion.div>
              )}
              <AnimatePresence initial={false}>
                {historyLoading && <p className="text-center text-[12px] text-slate-400">Restoring conversation…</p>}
                {messages.map((m) => (
                  <motion.div key={m.id} layout="position" initial={reduceMotion ? false : { opacity: 0, y: 9, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : .22 }} className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                    {m.role === "assistant" && <div aria-hidden="true" className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] border border-cyan-300/15 bg-cyan-500/10"><BrandMark small /></div>}
                    <div className={`min-w-0 max-w-[92%] space-y-2 sm:max-w-[90%] sm:space-y-3 overflow-hidden rounded-[19px] px-3.5 py-3 text-[13px] leading-[1.72] ${m.role === "user" ? "rounded-br-[6px] border border-cyan-300/15 bg-gradient-to-br from-[#15456A] to-[#134054] text-white shadow-[0_6px_25px_rgba(42,131,196,.14)]" : "rounded-bl-[6px] border border-white/[.085] bg-[#122732]/75 text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,.025)]"}`}>
                      {m.text ? <p className="whitespace-pre-wrap break-words">{m.text}</p> : loading && m.role === "assistant" ? (
                        <div className="flex items-center gap-1.5 py-1" role="status" aria-label="AI is thinking">
                          {[0,1,2].map((i) => <motion.span key={i} animate={reduceMotion ? {} : { opacity: [.3, 1, .3], y: [0, -3, 0] }} transition={{ duration: 1.05, repeat: Infinity, delay: i * .18 }} className="h-1.5 w-1.5 rounded-full bg-cyan-300" />)}<span className="ml-2 text-[11px] text-slate-400">{m.statusText || "Thinking"}</span>
                        </div>
                      ) : null}

                      {m.results && <div className="space-y-2 border-t border-white/[.08] pt-3">
                        {m.results.map((lead, index) => <motion.div key={lead.id} initial={reduceMotion ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .23, delay: index * .045 }} className="rounded-xl border border-white/[.09] bg-[#0A202A]/80 p-3 transition-colors hover:border-cyan-300/25">
                          <div className="flex items-start justify-between gap-2"><p className="min-w-0 break-words text-[12px] font-semibold leading-snug text-white">{lead.name}</p>{lead.rating !== null && <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-amber-200"><Star size={11} fill="currentColor"/>{lead.rating}</span>}</div>
                          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400"><MapPin size={11} className="shrink-0"/>{[lead.category, lead.city].filter(Boolean).join(" · ")}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[.06] pt-2 text-[10px] text-slate-400"><span className={`inline-flex items-center gap-1 ${!lead.website ? "text-cyan-200" : ""}`}><Globe2 size={11}/>{lead.website ? "Has website" : "No website"}</span><span className="inline-flex items-center gap-1"><Phone size={11}/>{lead.phone || "No phone"}</span></div>
                        </motion.div>)}
                        {typeof m.total === "number" && <div className="flex flex-wrap items-center justify-between gap-2 pt-1"><span className="text-[10px] text-slate-400">Showing up to 5 of {m.total} saved leads</span><button type="button" onClick={() => { setOpen(false); router.push("/dashboard"); }} className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:text-cyan-100">Open dashboard <ArrowUpRight size={13}/></button></div>}
                      </div>}

                      {m.proposal && <div className="space-y-3 rounded-2xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/[.13] to-cyan-500/[.06] p-3.5">
                        <div className="flex items-center gap-2 text-[12px] font-semibold text-white"><span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-300/20 bg-cyan-400/15"><ShieldCheck size={15} className="text-cyan-200" /></span> Scrape approval</div>
                        <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/[.07] bg-black/20 p-3 text-[11px]"><div><span className="text-slate-500">Niche</span><p className="mt-1 break-words font-semibold text-slate-100">{m.proposal.keyword}</p></div><div><span className="text-slate-500">Location</span><p className="mt-1 break-words font-semibold text-slate-100">{m.proposal.location}</p></div><div><span className="text-slate-500">Max leads</span><p className="mt-1 font-semibold text-slate-100">{m.proposal.count} / 10</p></div><div><span className="text-slate-500">Capacity at proposal</span><p className="mt-1 font-semibold text-slate-100">{m.proposal.remaining}</p></div></div>
                        {m.jobId ? <div className="space-y-2">
                          <div className={`flex items-start gap-2 text-[11px] leading-relaxed ${m.job?.status === "FAILED" || m.job?.stale ? "text-amber-200" : m.job?.status === "COMPLETED" ? "text-emerald-300" : "text-cyan-200"}`}>
                            {m.job?.status === "COMPLETED" ? <CheckCircle2 size={15} className="mt-0.5 shrink-0"/> : m.job?.status === "RUNNING" ? <Loader2 size={15} className="mt-0.5 shrink-0 animate-spin"/> : <Zap size={15} className="mt-0.5 shrink-0"/>}
                            <span>{m.job?.stale ? "This job hasn't updated recently. Check its status before retrying." : m.job?.status === "FAILED" ? "Scrape failed. Check the job before attempting another scrape." : m.job?.status === "COMPLETED" ? `Completed — ${m.job.resultCount} lead(s) saved.` : m.job?.status === "RUNNING" ? "Scraping in progress. Results will appear in your dashboard." : "Request accepted. Waiting for the scraper…"}</span>
                          </div>
                          <button type="button" onClick={() => { setOpen(false); router.push("/dashboard"); }} className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:text-cyan-100">View scrape console <ExternalLink size={12}/></button>
                        </div> : <>
                          <p className="text-[10px] leading-relaxed text-slate-400">Nothing starts until you confirm. Capacity and limits are checked again at confirmation. Expires in 10 minutes.</p>
                          <motion.button type="button" whileTap={reduceMotion ? {} : { scale: .98 }} disabled={loading || Boolean(confirming) || Date.now() > new Date(m.proposal.expiresAt).getTime()} onClick={() => { void confirm(m.proposal!, m.id, m.serverId || m.id); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-cyan-600 px-3 py-2.5 text-[12px] font-semibold text-white shadow-[0_7px_18px_rgba(52,136,195,.19)] transition-opacity hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">
                            {confirming === m.proposal.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={15} />}{confirming === m.proposal.id ? "Confirming…" : "Confirm scrape"}
                          </motion.button>
                        </>}
                      </div>}
                      {m.error && <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[.07] px-3 py-2 text-[11px] leading-relaxed text-rose-200">{m.error}</div>}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              <div ref={bottomRef} />
            </div>

            <form className="relative z-10 shrink-0 border-t border-white/[.06] bg-[#091923]/95 px-3.5 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 sm:px-4" onSubmit={e => { e.preventDefault(); void send(); }}>
              <div ref={actionMenuRef} className="relative">
                <AnimatePresence>
                  {actionMenuOpen && (
                    <motion.div
                      role="menu"
                      aria-label="LeadGen quick actions"
                      id="leadgen-chat-quick-actions"
                      initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                      transition={{ duration: 0.18, ease: "easeOut" }}
                      className="absolute bottom-[calc(100%+12px)] left-0 right-0 z-30 max-h-[min(380px,55dvh)] overflow-y-auto overscroll-contain rounded-[22px] border border-cyan-300/20 bg-[#122B35]/98 p-2.5 shadow-[0_24px_70px_rgba(0,0,0,0.75),0_0_36px_rgba(62,154,211,0.14)] backdrop-blur-2xl [scrollbar-width:thin]"
                    >
                      <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-1">
                        <div className="flex items-center gap-2 text-[12px] font-semibold text-white"><Sparkles size={14} className="text-cyan-300"/> Quick actions</div>
                        <span className="text-[10px] text-slate-400">Choose what to do</span>
                      </div>
                      {QUICK_ACTION_GROUPS.map(group => (
                        <div key={group.label} className="mb-2 last:mb-0">
                          <p className="px-2 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-400">{group.label}</p>
                          <div className="grid grid-cols-2 gap-1.5">
                            {group.actions.map(action => (
                              <button
                                key={action.label}
                                type="button"
                                role="menuitem"
                                disabled={loading || historyLoading}
                                onClick={() => { setActionMenuOpen(false); void send(action.prompt, action.action); }}
                                className="flex min-h-11 items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.035] px-2.5 py-2 text-left text-[11px] font-medium leading-snug text-slate-200 transition-[background,border-color,transform] duration-150 hover:-translate-y-px hover:border-cyan-400/35 hover:bg-cyan-400/[0.12] focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:opacity-40"
                              >
                                <action.icon size={15} className="shrink-0 text-cyan-300"/>
                                <span>{action.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                      <p className="px-2 pt-1.5 text-[10px] leading-relaxed text-slate-500">Quick actions use the same chat tools. Starting a scrape still requires your confirmation.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <div className="group flex items-end gap-2 rounded-[19px] border border-cyan-300/20 bg-white/[.045] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,.02)] transition-[border-color,box-shadow] duration-200 focus-within:border-cyan-300/60 focus-within:shadow-[0_0_0_3px_rgba(121,194,238,.09)]">
                <button
                  type="button"
                  aria-label={actionMenuOpen ? "Close quick actions" : "Open quick actions"}
                  aria-expanded={actionMenuOpen}
                  aria-controls="leadgen-chat-quick-actions"
                  title="Quick actions"
                  onClick={() => setActionMenuOpen(v => !v)}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-cyan-300 ${actionMenuOpen ? "border-cyan-400/50 bg-cyan-500/25 text-cyan-100" : "border-white/10 bg-white/[.055] text-slate-300 hover:border-cyan-400/30 hover:bg-cyan-400/15 hover:text-white"}`}
                >
                  <motion.span animate={{ rotate: actionMenuOpen ? 45 : 0 }} transition={{ duration: reduceMotion ? 0 : .2 }}><Plus size={19} strokeWidth={2}/></motion.span>
                </button>
                <textarea ref={inputRef} aria-label="Message LeadGen AI" value={input} maxLength={3000} rows={1} placeholder="Ask LeadGen anything about your leads..." onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} className="max-h-28 min-h-[36px] flex-1 resize-none bg-transparent px-2 py-2 text-[13px] leading-5 text-white outline-none placeholder:text-slate-500" />
                {loading ? <button type="button" aria-label="Stop response" title="Stop response" onClick={() => abortRef.current?.abort()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[.07] text-slate-200 transition-colors hover:bg-white/10"><X size={16}/></button> : <motion.button whileHover={reduceMotion ? {} : { scale: 1.06 }} whileTap={reduceMotion ? {} : { scale: .92 }} type="submit" disabled={!input.trim()} aria-label="Send message" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#B5F2FF] to-[#348DCE] text-[#06151E] shadow-[0_3px_12px_rgba(62,145,205,.24)] transition-opacity disabled:cursor-not-allowed disabled:opacity-35"><ArrowUp size={18} strokeWidth={2.3}/></motion.button>}
              </div>
              <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[10px] text-slate-500"><ShieldCheck size={11}/> Scrapes require your approval · AI may make mistakes</p>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!open && <motion.button
          key="chat-launcher"
          type="button"
          aria-label="Open LeadGen AI chat"
          title="Ask LeadGen AI"
          onClick={() => setOpen(true)}
          initial={reduceMotion ? false : { opacity: 0, y: 15, scale: .75 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: .8 }}
          whileHover={reduceMotion ? {} : { y: -4, scale: 1.055 }}
          whileTap={reduceMotion ? {} : { scale: .93 }}
          transition={simpleTransition}
          className="assistant-launcher pointer-events-auto absolute"
        >
          <span className="assistant-launcher-shell" aria-hidden="true">
            <span className="assistant-launcher-visor">
              <span className="assistant-launcher-eyes" />
            </span>
            <span className="assistant-launcher-glint" />
          </span>
        </motion.button>}
      </AnimatePresence>
    </div>
  );
}
