"use client";

import { record } from "@/components/site-analytics";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Mail, LockKeyhole } from "lucide-react";
import { GoogleButton } from "@/components/auth/google-button";
import { CHAT_URL } from "@/lib/chat/navigation";
import styles from "./auth-experience.module.css";

const AUTH_ERRORS: Record<string, string> = {
  OAuthAccountNotLinked: "This email is registered with another sign-in method. Use your original sign-in method.",
  AccessDenied: "This account cannot sign in right now.",
  Configuration: "Google sign-in is temporarily unavailable.",
};

// The same geographic mask as the homepage, projected once. Only the light
// moving along each route animates, keeping work off the typing path.
function Horizon() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const image = new Image();
    image.onload = () => {
      const mask = document.createElement("canvas");
      mask.width = 768;
      mask.height = 384;
      const ctx = mask.getContext("2d");
      const globe = canvas.getContext("2d");
      if (!ctx || !globe) return;
      ctx.drawImage(image, 0, 0, 768, 384);
      const pixels = ctx.getImageData(0, 0, 768, 384).data;
      const size = canvas.width;
      const radius = size / 2;
      const tilt = .34;
      const rows = 203;
      globe.clearRect(0, 0, size, size);
      globe.fillStyle = "#8cdeff";
      for (let i = 0; i < rows; i++) {
        const v = (i + .5) / rows;
        const lat = (.5 - v) * Math.PI;
        const ring = Math.cos(lat);
        const count = Math.round(2 * rows * ring);
        for (let j = 0; j < count; j++) {
          const u = (j + .5 * (i % 2)) / count;
          if (pixels[(Math.floor(v * 384) * 768 + Math.floor(u * 768)) * 4] < 128) continue;
          const lon = (u - .5) * Math.PI * 2 - .61;
          const y = Math.sin(lat);
          const z = ring * Math.cos(lon);
          const depth = z * Math.cos(tilt) + y * Math.sin(tilt);
          if (depth < .06) continue;
          const px = radius * (1 + ring * Math.sin(lon));
          const py = radius * (1 - y * Math.cos(tilt) + z * Math.sin(tilt));
          globe.globalAlpha = (.23 + .57 * depth) * (1 - py / size * .64);
          globe.beginPath();
          globe.arc(px, py, 1 + 2.35 * depth, 0, 2 * Math.PI);
          globe.fill();
        }
      }
    };
    image.src = "/folio/land.png";
    return () => { image.onload = null; };
  }, []);
  return (
    <div className={styles.horizon} aria-hidden="true">
      <div className={styles.earth}>
        <canvas ref={ref} width="1440" height="1440" />
        <svg viewBox="0 0 600 600" fill="none" className={styles.routes}>
          {[
            "M130 201 Q262 8 391 114",
            "M391 114 Q537 124 510 324",
            "M130 201 Q186 380 510 324",
            "M255 80 Q319 15 391 114",
          ].map((path, index) => (
            <g key={path}>
              <path d={path} stroke="#96e6ff" strokeOpacity=".32" strokeWidth=".85" />
              <path d={path} pathLength="100" stroke="#b2f6ff" strokeWidth="1.5" strokeLinecap="round"
                strokeDasharray="5 95" className={styles.signal} style={{animationDelay: `-${index * 1.4}s`}} />
            </g>
          ))}
          {[[130,201],[391,114],[510,324],[255,80]].map(([x,y]) => (
            <g key={x}>
              <circle cx={x} cy={y} r="11" fill="#52ddff" opacity=".13" />
              <circle cx={x} cy={y} r="6" fill="#52ddff" opacity=".42" />
              <circle cx={x} cy={y} r="2.9" fill="#e4fbff" />
            </g>
          ))}
        </svg>
      </div>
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
        record("sign_up");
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
          <svg className={styles.brandMark} viewBox="0 0 36 36" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round">
            <circle cx="18" cy="18" r="15" strokeDasharray="72 24" />
            <circle cx="18" cy="18" r="9" strokeDasharray="43 15" />
            <path d="M17 19 31 5m-8 0h8v8" />
          </svg>
          LeadGen
        </Link>
        <Link href="/" className={styles.back}><ArrowLeft size={16} aria-hidden="true" /> Back to home</Link>
      </header>
      <div className={styles.stage}>
        <Horizon />
        <section className={styles.formSide} aria-labelledby="auth-title">
          <div className={styles.formContent}>
            <h1 id="auth-title" className={styles.title}>
              {isLogin ? "Welcome back" : verifying ? "Check your email" : accountCreated ? "Sign in" : "Create account"}<span>.</span>
            </h1>
            {verifying && <p className={styles.subtitle}>Enter the six-digit code sent to <strong>{email.trim()}</strong>.</p>}
            {error && <p className={styles.error} role="alert">{error}</p>}
            {accountCreated && notice && <p role="status" className={styles.otpNotice}>{notice}</p>}
            {!verifying && <><div className={styles.googleWrap}>
              <GoogleButton openChat={openChat} label={isLogin ? "Sign in with Google" : "Sign up with Google"} />
            </div>
            <div className={styles.credentialDivider}><span /> or <span /></div></>}
            <form onSubmit={handleSubmit} className={styles.form}>
              {verifying ? <>
                <div className={styles.otpPanel}>
                  <label htmlFor="verification-code">Verification code</label>
                  <input id="verification-code" className={styles.otpInput} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus readOnly={isSubmitting} value={code} onChange={e => handleCodeChange(e.target.value)} placeholder="000000" />
                  <p className={styles.otpHint}>Use the latest code within 10 minutes.</p>
                  {notice && <p role="status" className={styles.otpNotice}>{notice}</p>}
                </div>
                <div className={styles.otpActions}>
                  <button type="button" disabled={isSubmitting} onClick={() => { setChallenge(""); setCode(""); setError(null); setNotice(""); }}>Edit details</button>
                  <button type="button" disabled={isSubmitting || secondsLeft > 0} onClick={resendCode}>{secondsLeft > 0 ? `Resend in ${secondsLeft}s` : "Resend code"}</button>
                </div>
              </> : <>
              <label htmlFor="email">Email address</label>
              <div className={styles.field}>
                <Mail size={17} aria-hidden="true" />
                <input id="email" type="email" autoComplete="email" maxLength={254} required readOnly={isSubmitting || accountCreated} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              <label htmlFor="password">Password</label>
              <div className={styles.field}>
                <LockKeyhole size={17} aria-hidden="true" />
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
