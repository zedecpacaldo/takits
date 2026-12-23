import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import type { Transporter } from "nodemailer";
import type SMTPPool from "nodemailer/lib/smtp-pool";
import { gmailAppPassword, gmailUser } from "./config";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  /** Display name shown in the From header (the couple's names). */
  fromName: string;
  replyTo?: string[];
}

export function buildMailOptions(msg: OutgoingEmail, fromAddress: string): Mail.Options {
  return {
    from: { name: msg.fromName, address: fromAddress },
    to: msg.to,
    subject: msg.subject,
    html: msg.html,
    ...(msg.replyTo && msg.replyTo.length > 0 ? { replyTo: msg.replyTo } : {}),
  };
}

let cached: { key: string; transporter: Transporter<SMTPPool.SentMessageInfo> } | null = null;

function getTransporter(user: string, pass: string): Transporter<SMTPPool.SentMessageInfo> {
  const key = `${user}\u0000${pass}`;
  if (!cached || cached.key !== key) {
    cached?.transporter.close();
    cached = {
      key,
      transporter: nodemailer.createTransport({
        pool: true,
        maxConnections: 1,
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
        auth: { user, pass },
      }),
    };
  }
  return cached.transporter;
}

/** True when both the sender address and the app password are set. Never throws. */
export function isEmailConfigured(): boolean {
  try {
    return Boolean(gmailUser.value()) && Boolean(gmailAppPassword.value());
  } catch {
    return false;
  }
}

/** Returns true only when Gmail accepted the message for every recipient. Never throws. */
export async function sendEmail(msg: OutgoingEmail): Promise<boolean> {
  try {
    const user = gmailUser.value();
    const pass = gmailAppPassword.value();
    if (!user || !pass) {
      console.log("Gmail not configured, skipping email:", { to: msg.to, subject: msg.subject });
      return false;
    }

    const info = await getTransporter(user, pass).sendMail(buildMailOptions(msg, user));
    if (info.accepted.length > 0 && info.rejected.length === 0) {
      console.log("Email sent successfully to:", msg.to);
      return true;
    }
    console.error("Email rejected:", {
      to: msg.to,
      subject: msg.subject,
      accepted: info.accepted,
      rejected: info.rejected,
    });
    return false;
  } catch (error) {
    console.error("Failed to send email:", { to: msg.to, subject: msg.subject, error });
    return false;
  }
}
