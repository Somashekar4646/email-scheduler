import nodemailer, { Transporter } from "nodemailer";
import { config } from "../config";

let transporterPromise: Promise<Transporter> | null = null;

/**
 * Lazily creates (and caches) a nodemailer transporter pointed at Ethereal.
 * If ETHEREAL_USER/PASS aren't set in .env, we mint a fresh disposable
 * Ethereal test account on first use — handy for local dev, but for a
 * "multiple senders" setup you'll usually want fixed creds per sender
 * (see `getTransporterFor`).
 */
async function createTransporter(user?: string, pass?: string) {
  let account = { user, pass };
  if (!account.user || !account.pass) {
    const testAccount = await nodemailer.createTestAccount();
    account = { user: testAccount.user, pass: testAccount.pass };
  }
  return nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    auth: { user: account.user, pass: account.pass },
  });
}

/** Default shared transporter (used when a sender has no dedicated creds). */
export function getDefaultTransporter(): Promise<Transporter> {
  if (!transporterPromise) {
    transporterPromise = createTransporter(
      config.ethereal.user,
      config.ethereal.pass
    );
  }
  return transporterPromise;
}

export interface SendResult {
  messageId: string;
  previewUrl: string | false;
}

export async function sendMail(opts: {
  from: string;
  to: string;
  subject: string;
  html: string;
}): Promise<SendResult> {
  const transporter = await getDefaultTransporter();
  const info = await transporter.sendMail({
    from: opts.from,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  });
  return {
    messageId: info.messageId,
    previewUrl: nodemailer.getTestMessageUrl(info),
  };
}
