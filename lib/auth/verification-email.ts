import { SignupError } from "./signup-error";

export function verificationEmailConfig() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!key || !from) throw new SignupError(503, "Email verification is temporarily unavailable. Please try again later.");
  return { key, from };
}

export function verificationEmailContent(code: string) {
  if (!/^\d{6}$/.test(code)) throw new Error("Invalid verification code");
  return {
    subject: "Your LeadGen verification code",
    text: `Your LeadGen verification code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email. Never share your code.`,
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#080e18;font-family:Arial,sans-serif;color:#eef6ff"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#080e18"><tr><td align="center" style="padding:32px 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:500px;background:#101c2b;border:1px solid #304a60;border-radius:18px"><tr><td style="padding:30px 26px"><div style="font-size:23px;font-weight:bold;color:#b9eeff">Lead<span style="color:#64d5f4">Gen</span></div><div style="margin-top:30px;font-size:11px;letter-spacing:2px;color:#8edbf1">ACCOUNT VERIFICATION</div><h1 style="font-size:25px;color:#f0f7ff;line-height:1.3;margin:12px 0">Verify your email address.</h1><p style="font-size:15px;line-height:1.6;color:#b6c9d9">Enter this one-time code in LeadGen to finish creating your account.</p><div style="background:#0a1421;border:1px solid #416778;border-radius:12px;margin:24px 0;padding:22px 8px;text-align:center;font-size:32px;letter-spacing:6px;font-weight:bold;color:#a3edff">${code}</div><p style="font-size:13px;line-height:1.6;color:#b6c9d9">Expires in <strong>10 minutes</strong>. Never share this code. If you didn't request it, simply ignore this email.</p><div style="border-top:1px solid #304a60;margin-top:25px;padding-top:18px;font-size:12px;color:#93a9ba">LeadGen · tryleadgen.app</div></td></tr></table></td></tr></table></body></html>`,
  };
}

export async function sendVerificationEmail(email: string, code: string, challenge: string) {
  const { key, from } = verificationEmailConfig();
  const content = verificationEmailContent(code);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `leadgen-signup-${challenge}` },
      body: JSON.stringify({ from, to: [email], ...content }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("[auth/otp] Resend rejected request", response.status);
      throw new Error("Email provider rejected request");
    }
    const result = await response.json() as { id?: unknown };
    if (typeof result.id !== "string" || !result.id) throw new Error("Missing provider message ID");
  } catch {
    // Never log the provider response body, key, recipient, or code.
    throw new SignupError(503, "Could not send your verification code. Please try again in a minute.");
  }
}
