"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Radar } from "lucide-react";
import { GoogleButton } from "@/components/auth/google-button";
import { CHAT_URL } from "@/lib/chat/navigation";
import styles from "./auth-experience.module.css";

const AUTH_ERRORS: Record<string, string> = {
  OAuthAccountNotLinked: "This email is registered with another sign-in method. Use your original sign-in method.",
  AccessDenied: "This account cannot sign in right now.",
  Configuration: "Google sign-in is temporarily unavailable.",
};

// Deterministic geometry: no random values during server rendering.
const particles = Array.from({ length: 112 }, (_, i) => {
  const a = i * 2.399963229728653;
  const radius = 66 + Math.sqrt((i + 0.5) / 112) * 151;
  return { x: 300 + Math.cos(a) * radius, y: 300 + Math.sin(a) * radius,
    r: i % 13 === 0 ? 2.1 : i % 3 === 0 ? 1.2 : 0.75, opacity: 0.16 + (i % 9) * 0.075 };
});

function OrbitalArtwork() {
  function track(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--pointer-x", `${(event.clientX - rect.left) / rect.width * 100}%`);
    el.style.setProperty("--pointer-y", `${(event.clientY - rect.top) / rect.height * 100}%`);
  }
  function reset(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.setProperty("--pointer-x", "50%");
    event.currentTarget.style.setProperty("--pointer-y", "48%");
  }
  return (
    <div className={styles.artwork} aria-hidden="true" onPointerMove={track} onPointerLeave={reset}>
      <div className={styles.artGrid} />
      <div className={styles.pointerLight} />
      <svg className={styles.instrument} viewBox="0 0 600 600" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="lg-auth-core">
            <stop offset="0" stopColor="#1A3353" stopOpacity=".9" />
            <stop offset=".58" stopColor="#0C1728" stopOpacity=".9" />
            <stop offset="1" stopColor="#070E1C" stopOpacity=".1" />
          </radialGradient>
          <linearGradient id="lg-auth-arc" x1="70" y1="90" x2="525" y2="520" gradientUnits="userSpaceOnUse">
            <stop stopColor="#58D4FF" /><stop offset=".46" stopColor="#58D4FF" /><stop offset="1" stopColor="#58D4FF" />
          </linearGradient>
          <linearGradient id="lg-auth-scan" x1="300" y1="300" x2="300" y2="76" gradientUnits="userSpaceOnUse">
            <stop stopColor="#90E6FF" stopOpacity="0" /><stop offset="1" stopColor="#90E6FF" stopOpacity=".32" />
          </linearGradient>
          <radialGradient id="lg-auth-halo"><stop stopColor="#90E6FF" stopOpacity=".17"/><stop offset="1" stopColor="#90E6FF" stopOpacity="0"/></radialGradient>
        </defs>
        <circle cx="300" cy="300" r="295" fill="url(#lg-auth-halo)" />
        <g className={styles.aperture}>
          <circle cx="300" cy="300" r="224" fill="url(#lg-auth-core)" stroke="#435875" strokeOpacity=".65" />
          {[76, 116, 154, 190, 252].map((r) => <circle key={r} cx="300" cy="300" r={r} stroke="#58D4FF" strokeOpacity=".17" strokeDasharray={r === 252 ? "2 8" : undefined} />)}
          {particles.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={i % 5 === 0 ? "#58D4FF" : "#58D4FF"} opacity={p.opacity} />)}
          <g className={styles.scan}>
            <path d="M300 300 L300 76 A224 224 0 0 1 412 106 Z" fill="url(#lg-auth-scan)" />
            <path d="M300 300V76" stroke="#58D4FF" strokeWidth="1.2" opacity=".85" />
            <circle cx="300" cy="76" r="3.5" fill="#F1F6FF" />
          </g>
          <g className={styles.outerOrbit}>
            <circle cx="300" cy="300" r="224" stroke="url(#lg-auth-arc)" strokeWidth="2.2" strokeDasharray="235 85 65 360 230 432" strokeLinecap="round" />
            <circle cx="300" cy="300" r="233" stroke="#90E6FF" strokeOpacity=".44" strokeDasharray="68 664 140 592" />
            <circle cx="300" cy="76" r="5" fill="#58D4FF" />
            <circle cx="524" cy="300" r="3" fill="#90E6FF" />
          </g>
          <g className={styles.innerOrbit}>
            <circle cx="300" cy="300" r="102" stroke="#90E6FF" strokeOpacity=".8" strokeDasharray="108 44 80 409" strokeWidth="1.5" />
            <circle cx="300" cy="198" r="4" fill="#F1F6FF" />
          </g>
          <circle cx="300" cy="300" r="63" stroke="#90E6FF" strokeOpacity=".55" fill="#0C1728" />
          <g className={styles.coreMark} stroke="#58D4FF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M300 267a33 33 0 1 0 33 33M300 281a19 19 0 1 0 19 19M300 300l34-34" />
            <circle cx="300" cy="300" r="3.5" fill="#58D4FF" stroke="none" />
            <path d="M326 266h8v8" />
          </g>
          <g stroke="#58D4FF" strokeOpacity=".7" className={styles.traces}>
            <path d="M60 172h70l49 49M540 428h-70l-49-49M83 466v42h42M517 134V92h-42M300 30v19M300 551v19M30 300h19M551 300h19" />
            <circle cx="179" cy="221" r="3" fill="#58D4FF" /><circle cx="421" cy="379" r="3" fill="#58D4FF" />
          </g>
        </g>
      </svg>
      <div className={styles.frameCorners}><span/><span/><span/><span/></div>
    </div>
  );
}

export default function AuthExperience({ mode, openChat = false }: { mode: "login" | "register"; openChat?: boolean }) {
  const isLogin = mode === "login";
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inFlight = useRef(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [resendUntil, setResendUntil] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [notice, setNotice] = useState("");
  const verifying = !isLogin && !!challenge && !accountCreated;

  useEffect(() => {
    if (!resendUntil) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendUntil - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendUntil]);

  async function sendCode() {
    const response = await fetch("/api/auth/register/code", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || typeof data.challenge !== "string") {
      setError(typeof data.error === "string" ? data.error : "Could not send your verification code. Try again.");
      return;
    }
    setChallenge(data.challenge);
    setCode("");
    setSecondsLeft(60);
    setResendUntil(Date.now() + 60_000);
    setNotice("Code sent. Check your inbox or spam folder.");
  }

  async function resendCode() {
    if (inFlight.current || secondsLeft > 0 || !verifying) return;
    inFlight.current = true;
    setIsSubmitting(true); setError(null); setNotice("");
    try { await sendCode(); }
    catch { setError("Could not send your verification code. Try again."); }
    finally { inFlight.current = false; setIsSubmitting(false); }
  }

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code) {
      setError(Object.prototype.hasOwnProperty.call(AUTH_ERRORS, code) ? AUTH_ERRORS[code] : "Sign-in failed. Please try again.");
    }
  }, [isLogin]);

  async function submit(enteredCode = code) {
    if (inFlight.current || (verifying && !/^\d{6}$/.test(enteredCode))) return;
    inFlight.current = true;
    setError(null);
    setIsSubmitting(true);
    let created = accountCreated;
    let justCreated = false;
    try {
      if (!isLogin && !accountCreated) {
        if (!challenge) { await sendCode(); return; }
        setNotice("Verifying your email…");
        const response = await fetch("/api/auth/register", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, challenge, code: enteredCode }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          setError(typeof data.error === "string" ? data.error : "Registration failed. Try again.");
          setNotice("");
          // Clear an incorrect code so the next six digits can trigger verification.
          // Keep a valid code available for manual retry after transient failures.
          if (response.status === 400) setCode("");
          return;
        }
        created = true;
        justCreated = true;
        setAccountCreated(true);
        setChallenge(""); setCode(""); setNotice("Email verified. Signing you in…"); setResendUntil(0); setSecondsLeft(0);
      }
      // Reuse the existing credentials provider. A freshly created account can
      // retry sign-in once; ordinary login attempts are not retried.
      const trySignIn = () => signIn("credentials", { email, password, redirect: false });
      let result;
      try { result = await trySignIn(); }
      catch (error) { if (!justCreated) throw error; }
      if (justCreated && (!result || result.error || !result.ok)) {
        await new Promise(resolve => setTimeout(resolve, 400));
        result = await trySignIn();
      }
      if (!result || result.error || !result.ok) {
        setError(created ? "Email verified and account created. Automatic sign-in failed. Please sign in below." : "Invalid email or password, or too many attempts. Try again later.");
        setNotice("");
        return;
      }
      if (justCreated) { window.location.assign("/dashboard"); return; }
      router.push(openChat ? CHAT_URL : "/dashboard");
      router.refresh();
    } catch {
      setNotice("");
      setError(created ? "Your account was created. Please sign in below." : "Something went wrong. Please try again.");
    } finally {
      inFlight.current = false;
      setIsSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  function handleCodeChange(value: string) {
    if (inFlight.current) return;
    const next = value.replace(/[^0-9]/g, "").slice(0, 6);
    setCode(next);
    setError(null);
    // Use the new input value directly, not the previous React state.
    if (next.length === 6) void submit(next);
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="LeadGen home">
          <span className={styles.brandMark}><Radar size={21} strokeWidth={1.7} /></span>
          <span>Lead<span className={styles.brandAccent}>Gen</span></span>
        </Link>
        <Link href="/" className={styles.back}><ArrowLeft size={16} aria-hidden="true" /> Back to home</Link>
      </header>
      <div className={styles.stage}>
        <OrbitalArtwork />
        <section className={styles.formSide} aria-labelledby="auth-title">
          <div className={styles.formContent}>
            <h1 id="auth-title" className={styles.title}>{isLogin ? "Welcome back." : verifying ? "Verify your email." : "Create your account."}</h1>
            <p className={styles.subtitle}>{isLogin ? "Continue to your workspace." : verifying ? `Enter the six-digit code sent to ${email.trim()}.` : "Verify your email to create a workspace."}</p>
            {error && <p className={styles.error} role="alert">{error}</p>}
            {accountCreated && notice && <p role="status" className={styles.otpNotice}>{notice}</p>}
            {!verifying && <><div className={styles.googleWrap}>
              <GoogleButton openChat={openChat} label={isLogin ? "Sign in with Google" : "Sign up with Google"} />
            </div>
            <div className={styles.credentialDivider}><span /> or use email <span /></div></>}
            <form onSubmit={handleSubmit} className={styles.legacyForm}>
              {verifying ? <>
                <div className={styles.otpPanel}>
                  <label htmlFor="verification-code">Verification code</label>
                  <input id="verification-code" className={styles.otpInput} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus readOnly={isSubmitting} value={code} onChange={e => handleCodeChange(e.target.value)} placeholder="000000" />
                  <p className={styles.otpHint}>Your code expires after 10 minutes. Only the latest code works.</p>
                  {notice && <p role="status" className={styles.otpNotice}>{notice}</p>}
                </div>
                <div className={styles.otpActions}>
                  <button type="button" disabled={isSubmitting} onClick={() => { setChallenge(""); setCode(""); setError(null); setNotice(""); }}>Change email / password</button>
                  <button type="button" disabled={isSubmitting || secondsLeft > 0} onClick={resendCode}>{secondsLeft > 0 ? `Resend in ${secondsLeft}s` : "Resend code"}</button>
                </div>
              </> : <>
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" autoComplete="email" maxLength={254} required readOnly={isSubmitting || accountCreated} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
              <label htmlFor="password">Password</label>
              <div className={styles.passwordWrap}>
                <input id="password" type={showPassword ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} minLength={isLogin ? undefined : 8} maxLength={isLogin ? 128 : 72} readOnly={isSubmitting} required value={password} onChange={e => setPassword(e.target.value)} placeholder={isLogin ? "Your password" : "At least 8 characters"} />
                <button type="button" className={styles.eye} aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
              </>}
              <button type="submit" disabled={isSubmitting || (verifying && code.length !== 6)} className={styles.submit}>{isSubmitting ? <><Loader2 size={17} className={styles.spinner} /> Please wait…</> : <>{isLogin || accountCreated ? "Sign in" : verifying ? "Verify code" : "Send verification code"} <ArrowRight size={17} /></>}</button>
            </form>
            <p className={styles.switchMode}>{isLogin ? "New to LeadGen?" : "Already have an account?"} <Link href={(isLogin ? "/register" : "/login") + (openChat ? "?chat=1" : "")}>{isLogin ? "Create an account" : "Sign in"} <ArrowRight size={14} aria-hidden="true" /></Link></p>
          </div>
        </section>
      </div>
    </main>
  );
}
