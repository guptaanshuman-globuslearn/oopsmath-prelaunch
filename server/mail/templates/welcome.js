// Welcome + confirm email. Plain text first; the HTML is a simple, inline-styled mirror.

export const SAT_DISCLAIMER =
  "SAT® is a trademark registered by the College Board, which is not affiliated with, and does not endorse, this website.";

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * @param {{ brandName: string, position: number, confirmUrl: string, referralUrl: string, unsubscribeUrl: string, resend?: boolean }} p
 */
export function welcomeEmail({ brandName, position, confirmUrl, referralUrl, unsubscribeUrl, resend = false }) {
  const subject = resend ? `Confirm your spot on the ${brandName} waitlist` : `You're #${position} on the ${brandName} waitlist. Confirm your email.`;

  const text = `${resend ? "Here is your confirmation link again." : "You're on the list."}

You're #${position} in line for ${brandName}.
Confirm your email so we can save your spot:
${confirmUrl}

Want to move up? Share your link.
Each friend who joins and confirms moves you up.
${referralUrl}

1 friend: the trick sheet.
3 friends: early access.
5 friends: a free month.

Didn't sign up? Ignore this email and you won't hear from us again.

— The ${brandName} team

Unsubscribe: ${unsubscribeUrl}

${SAT_DISCLAIMER}
`;

  const btn = "display:inline-block;padding:12px 20px;border-radius:10px;background:#1f2a5c;color:#ffffff;text-decoration:none;font-weight:600";
  const p = "margin:0 0 14px;font-size:16px;line-height:1.5;color:#1d1f24";
  const small = "margin:0 0 8px;font-size:12px;line-height:1.5;color:#6b7080";
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f5f4ef">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f4ef"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:14px;padding:28px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<tr><td>
<p style="margin:0 0 18px;font-size:20px;font-weight:700;color:#1f2a5c">${esc(brandName)}</p>
<p style="${p}">${resend ? "Here is your confirmation link again." : "You're on the list."}</p>
<p style="${p}">You're <strong>#${esc(position)}</strong> in line. Confirm your email so we can save your spot.</p>
<p style="margin:0 0 22px"><a href="${esc(confirmUrl)}" style="${btn}">Confirm my email</a></p>
<p style="${p}">Want to move up? Share your link. Each friend who joins and confirms moves you up.</p>
<p style="${p}"><a href="${esc(referralUrl)}" style="color:#1f2a5c;word-break:break-all">${esc(referralUrl)}</a></p>
<p style="${p}">1 friend: the trick sheet.<br>3 friends: early access.<br>5 friends: a free month.</p>
<p style="${p}">Didn't sign up? Ignore this email and you won't hear from us again.</p>
<p style="${p}">— The ${esc(brandName)} team</p>
<hr style="border:none;border-top:1px solid #e6e4dc;margin:20px 0">
<p style="${small}"><a href="${esc(unsubscribeUrl)}" style="color:#6b7080">Unsubscribe</a></p>
<p style="${small}">${esc(SAT_DISCLAIMER)}</p>
</td></tr></table>
</td></tr></table>
</body></html>`;

  return { subject, text, html };
}
