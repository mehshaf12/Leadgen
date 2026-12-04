"use client";

import { useEffect, useState, type FormEvent, type PointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Radar } from "lucide-react";
import { GoogleButton } from "@/components/auth/google-button";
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
            <stop offset="0" stopColor="#123751" stopOpacity=".9" />
            <stop offset=".58" stopColor="#0a1d31" stopOpacity=".9" />
            <stop offset="1" stopColor="#07111d" stopOpacity=".1" />
          </radialGradient>
          <linearGradient id="lg-auth-arc" x1="70" y1="90" x2="525" y2="520" gradientUnits="userSpaceOnUse">
            <stop stopColor="#9ef1ff" /><stop offset=".46" stopColor="#318bff" /><stop offset="1" stopColor="#8078ff" />
          </linearGradient>
          <linearGradient id="lg-auth-scan" x1="300" y1="300" x2="300" y2="76" gradientUnits="userSpaceOnUse">
            <stop stopColor="#70dfff" stopOpacity="0" /><stop offset="1" stopColor="#70dfff" stopOpacity=".32" />
          </linearGradient>
          <radialGradient id="lg-auth-halo"><stop stopColor="#42baff" stopOpacity=".17"/><stop offset="1" stopColor="#42baff" stopOpacity="0"/></radialGradient>
        </defs>
        <circle cx="300" cy="300" r="295" fill="url(#lg-auth-halo)" />
        <g className={styles.aperture}>
          <circle cx="300" cy="300" r="224" fill="url(#lg-auth-core)" stroke="#355b76" strokeOpacity=".65" />
          {[76, 116, 154, 190, 252].map((r) => <circle key={r} cx="300" cy="300" r={r} stroke="#6babc5" strokeOpacity=".17" strokeDasharray={r === 252 ? "2 8" : undefined} />)}
          {particles.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={i % 5 === 0 ? "#a7e9ff" : "#4b9bd0"} opacity={p.opacity} />)}
          <g className={styles.scan}>
            <path d="M300 300 L300 76 A224 224 0 0 1 412 106 Z" fill="url(#lg-auth-scan)" />
            <path d="M300 300V76" stroke="#aff6ff" strokeWidth="1.2" opacity=".85" />
            <circle cx="300" cy="76" r="3.5" fill="#e3faff" />
          </g>
          <g className={styles.outerOrbit}>
            <circle cx="300" cy="300" r="224" stroke="url(#lg-auth-arc)" strokeWidth="2.2" strokeDasharray="235 85 65 360 230 432" strokeLinecap="round" />
            <circle cx="300" cy="300" r="233" stroke="#4bb9ff" strokeOpacity=".44" strokeDasharray="68 664 140 592" />
            <circle cx="300" cy="76" r="5" fill="#b9f4ff" />
            <circle cx="524" cy="300" r="3" fill="#79b9ff" />
          </g>
          <g className={styles.innerOrbit}>
            <circle cx="300" cy="300" r="102" stroke="#6bdcff" strokeOpacity=".8" strokeDasharray="108 44 80 409" strokeWidth="1.5" />
            <circle cx="300" cy="198" r="4" fill="#c8f7ff" />
          </g>
          <circle cx="300" cy="300" r="63" stroke="#7fc8e8" strokeOpacity=".55" fill="#091b2d" />
          <g className={styles.coreMark} stroke="#a9efff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M300 267a33 33 0 1 0 33 33M300 281a19 19 0 1 0 19 19M300 300l34-34" />
            <circle cx="300" cy="300" r="3.5" fill="#a9efff" stroke="none" />
            <path d="M326 266h8v8" />
          </g>
          <g stroke="#7dacc5" strokeOpacity=".7" className={styles.traces}>
            <path d="M60 172h70l49 49M540 428h-70l-49-49M83 466v42h42M517 134V92h-42M300 30v19M300 551v19M30 300h19M551 300h19" />
            <circle cx="179" cy="221" r="3" fill="#b5efff" /><circle cx="421" cy="379" r="3" fill="#b5efff" />
          </g>
        </g>
      </svg>
      <div className={styles.frameCorners}><span/><span/><span/><span/></div>
    </div>
  );
}

export default function AuthExperience({ mode }: { mode: "login" | "register" }) {
  const isLogin = mode === "login";
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code) {
      setError(Object.prototype.hasOwnProperty.call(AUTH_ERRORS, code) ? AUTH_ERRORS[code] : "Sign-in failed. Please try again.");
    }
  }, [isLogin]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      if (!isLogin && !accountCreated) {
        const response = await fetch("/api/auth/register", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) { setError(data.error || "Registration failed. Try again."); return; }
        setAccountCreated(true);
      }
      const result = await signIn("credentials", { email, password, redirect: false });
      if (!result || result.error || !result.ok) {
        if (!isLogin) { setError("Your account was created. Please sign in using your email and password."); return; }
        setError("Invalid email or password, or too many attempts. Try again later.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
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
            <span className={styles.eyebrow}><span /> {isLogin ? "SIGN IN" : "GET STARTED"}</span>
            <h1 id="auth-title" className={styles.title}>{isLogin ? "Welcome back." : "Create your account."}</h1>
            <p className={styles.subtitle}>{isLogin ? "Continue to your workspace." : "Start finding your next customers."}</p>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.googleWrap}>
              <GoogleButton label={isLogin ? "Sign in with Google" : "Sign up with Google"} />
            </div>
            <div className={styles.credentialDivider}><span /> or use email <span /></div>
            <form onSubmit={handleSubmit} className={styles.legacyForm}>
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" autoComplete="email" maxLength={254} required readOnly={isSubmitting || accountCreated} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
              <label htmlFor="password">Password</label>
              <div className={styles.passwordWrap}>
                <input id="password" type={showPassword ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} minLength={isLogin ? undefined : 8} maxLength={isLogin ? 128 : 72} readOnly={isSubmitting} required value={password} onChange={e => setPassword(e.target.value)} placeholder={isLogin ? "Your password" : "At least 8 characters"} />
                <button type="button" className={styles.eye} aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
              <button type="submit" disabled={isSubmitting} className={styles.submit}>{isSubmitting ? <><Loader2 size={17} className={styles.spinner} /> Please wait…</> : <>{isLogin || accountCreated ? "Sign in" : "Create account"} <ArrowRight size={17} /></>}</button>
            </form>
            <p className={styles.switchMode}>{isLogin ? "New to LeadGen?" : "Already have an account?"} <Link href={isLogin ? "/register" : "/login"}>{isLogin ? "Create an account" : "Sign in"} <ArrowRight size={14} aria-hidden="true" /></Link></p>
          </div>
        </section>
      </div>
    </main>
  );
}
