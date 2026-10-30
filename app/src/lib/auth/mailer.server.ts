/**
 * Sends the two account emails (verify address, reset password) through Resend.
 *
 * `RESEND_API_KEY` and `MAIL_FROM` come from the environment. With no key the
 * link is logged on the server instead (not in production), so `npm run dev:auth` still works.
 */

export function mailConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim() && env.MAIL_FROM?.trim());
}

export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  if (!mailConfigured()) {
    // The links are account-takeover tokens: never write them to hosted logs.
    if (process.env.NODE_ENV === "production") {
      console.warn(`[mail not configured] not sent to=${to} subject=${subject}`);
      return;
    }
    console.log(`[mail not configured] to=${to} subject=${subject}\n${text}`);
    return;
  }
  const response = await fetch(process.env.RESEND_API_URL ?? "https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
  });
  if (!response.ok) throw new Error(`Mail provider refused the message (${response.status})`);
}
