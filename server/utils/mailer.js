// Sends transactional email.
//  - Tests: messages are collected in `outbox` (nothing is sent).
//  - RESEND_API_KEY set: sent through https://resend.com (free tier is enough for a store).
//  - Otherwise (local development): printed to the server console so links can be copied.
const outbox = [];

const appUrl = () => (process.env.APP_URL || process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const layout = (title, body) => `<!doctype html><html><body style="margin:0;background:#f3f4f6;font-family:Arial,sans-serif;color:#111827">
<div style="max-width:560px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden">
<div style="background:#1a73e8;color:#fff;padding:18px 24px;font-size:20px;font-weight:bold">LuxeSphere</div>
<div style="padding:24px"><h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(title)}</h1>${body}</div>
<div style="padding:14px 24px;background:#f9fafb;color:#4b5563;font-size:12px">You received this email because of your LuxeSphere account.</div>
</div></body></html>`;

const button = (href, label) =>
  `<p style="margin:20px 0"><a href="${href}" style="background:#1a73e8;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${escapeHtml(label)}</a></p>`;

async function sendMail({ to, subject, html, text }) {
  const msg = { to, subject, html, text: text || html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() };
  if (process.env.NODE_ENV === 'test') {
    outbox.push(msg);
    return { id: `test-${outbox.length}` };
  }
  if (!process.env.RESEND_API_KEY) {
    console.log(`\n📧 [email not sent — set RESEND_API_KEY to send]\n   To: ${to}\n   Subject: ${subject}\n   ${msg.text}\n`);
    return { id: 'console' };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'LuxeSphere <onboarding@resend.dev>', to, subject, html, text: msg.text })
  });
  if (!res.ok) throw new Error(`Email failed (${res.status}): ${await res.text()}`);
  return res.json();
}

module.exports = { sendMail, outbox, layout, button, escapeHtml, appUrl };
