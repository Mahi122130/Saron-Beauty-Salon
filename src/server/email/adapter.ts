import "server-only";
import nodemailer from "nodemailer";
import { getEnv } from "../env";

export type Email = { to: string; subject: string; text: string; html: string };

export interface EmailAdapter {
  send(email: Email): Promise<void>;
}

class SmtpEmailAdapter implements EmailAdapter {
  private readonly env = getEnv();
  private readonly transport = nodemailer.createTransport({
    host: this.env.SMTP_HOST,
    port: this.env.SMTP_PORT,
    secure: this.env.SMTP_SECURE,
    // Well within the time for which a queued message is reserved (messages/send.ts).
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
    socketTimeout: 60_000,
    auth: this.env.SMTP_USER ? { user: this.env.SMTP_USER, pass: this.env.SMTP_PASSWORD } : undefined,
  });

  async send(email: Email) {
    await this.transport.sendMail({ from: this.env.MAIL_FROM, ...email });
  }
}

let adapter: EmailAdapter | undefined;

export function getEmailAdapter(): EmailAdapter {
  return (adapter ??= new SmtpEmailAdapter());
}

/** For tests. */
export function setEmailAdapter(next: EmailAdapter | undefined) {
  adapter = next;
}
