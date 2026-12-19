/** E-Mail-Versand über die Resend-API (Railway-Variablen RESEND_API_KEY und MAIL_FROM, z. B. „HandicAPP <noreply@deine-domain.com>“). */
export const mailEnabled = () => !!process.env.RESEND_API_KEY && !!(process.env.MAIL_FROM ?? "").trim();

export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!mailEnabled()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(15000),
    });
    return res.ok;
  } catch { return false; }
}

/** Öffentliche Adresse der App für Links in E-Mails: Variable APP_URL (empfohlen), sonst die Adresse der Anfrage. */
export function appUrl(req: Request): string {
  const env = (process.env.APP_URL ?? "").trim().replace(/\/+$/, "");
  if (/^https?:\/\//.test(env)) return env;
  const h = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  return h ? `${req.headers.get("x-forwarded-proto") ?? "https"}://${h}` : "";
}
