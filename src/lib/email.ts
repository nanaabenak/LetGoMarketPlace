import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { appConfig } from "@/config/app";
import { emailDriverName } from "@/lib/env";

type MailOptions = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT || 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    disableFileAccess: true,
    disableUrlAccess: true,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASSWORD
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASSWORD,
          }
        : undefined,
  });
  return transporter;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function sendMail({ to, subject, text, html }: MailOptions): Promise<void> {
  const driver = emailDriverName();

  if (driver === "console") {
    console.info(
      `\n[email:console] To: ${to}\nSubject: ${subject}\n\n${text}\n`,
    );
    return;
  }

  if (!process.env.SMTP_HOST) {
    console.warn(
      "[email] EMAIL_DRIVER=smtp but SMTP_HOST is not configured. Email was not sent.",
    );
    return;
  }

  await getTransporter().sendMail({
    from: process.env.EMAIL_FROM || `${appConfig.name} <no-reply@localhost>`,
    // Auth callers supply one validated account email, not an address list.
    to: { name: "", address: to },
    subject,
    text,
    html,
  });
}

function layout(bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f6f5f0;font-family:Arial,Helvetica,sans-serif;color:#141a16;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e4e2d9;border-radius:12px;">
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 20px;font-size:18px;font-weight:700;color:#1e5942;">${escapeHtml(appConfig.name)}</p>
          ${bodyHtml}
          <p style="margin:28px 0 0;font-size:12px;color:#6b7269;line-height:1.6;">
            ${escapeHtml(appConfig.institution)} · ${escapeHtml(appConfig.campus)}<br/>
            Need help? Contact ${escapeHtml(appConfig.contactEmail)}.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendVerificationEmail(
  to: string,
  name: string,
  verificationUrl: string,
): Promise<void> {
  const safeName = escapeHtml(name);
  await sendMail({
    to,
    subject: `Verify your ${appConfig.name} email address`,
    text: `Hi ${name},\n\nWelcome to ${appConfig.name}. Verify your email address by opening this link:\n\n${verificationUrl}\n\nThis link expires in 24 hours. If you did not create an account, you can ignore this email.`,
    html: layout(`
      <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${safeName},</p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">Welcome to ${escapeHtml(appConfig.name)}. Verify your email address to finish setting up your account.</p>
      <p style="margin:0 0 20px;"><a href="${escapeHtml(verificationUrl)}" style="display:inline-block;background:#246f51;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;">Verify email address</a></p>
      <p style="margin:0;font-size:13px;color:#6b7269;line-height:1.6;">This link expires in 24 hours. If the button does not work, copy this address into your browser:<br/><span style="word-break:break-all;">${escapeHtml(verificationUrl)}</span></p>
    `),
  });
}

export async function sendPasswordResetEmail(
  to: string,
  name: string,
  resetUrl: string,
): Promise<void> {
  const safeName = escapeHtml(name);
  await sendMail({
    to,
    subject: `Reset your ${appConfig.name} password`,
    text: `Hi ${name},\n\nSomeone requested a password reset for your account. Open this link to choose a new password:\n\n${resetUrl}\n\nThis link expires in 1 hour and can only be used once. If you did not request this, ignore this email — your password will stay the same.`,
    html: layout(`
      <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${safeName},</p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">Someone requested a password reset for your ${escapeHtml(appConfig.name)} account.</p>
      <p style="margin:0 0 20px;"><a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#246f51;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;">Choose a new password</a></p>
      <p style="margin:0;font-size:13px;color:#6b7269;line-height:1.6;">This link expires in 1 hour and can only be used once. If you did not request this, you can ignore this email — your password will stay the same.</p>
    `),
  });
}
