import {
  semaphoreApiKey,
  smsEnabled,
  smsSenderName,
  twilioAccountSid,
  twilioAuthToken,
  twilioFrom,
} from "./config";

const SEMAPHORE_URL = "https://api.semaphore.co/api/v4/messages";
const TWILIO_API = "https://api.twilio.com/2010-04-01/Accounts";

export type SmsRoute =
  | { provider: "semaphore"; number: string }
  | { provider: "twilio"; number: string }
  | null;

/**
 * Philippine mobile numbers go through Semaphore as "639XXXXXXXXX"; every other
 * international number goes through Twilio in E.164. Philippine landlines and
 * numbers without a country code get null (nothing is sent).
 */
export function routeSms(phone: string): SmsRoute {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (/^639\d{9}$/.test(digits)) return { provider: "semaphore", number: digits };
  if (/^09\d{9}$/.test(digits)) return { provider: "semaphore", number: `63${digits.slice(1)}` };
  if (trimmed.startsWith("+") && !digits.startsWith("63") && /^\d{8,15}$/.test(digits)) {
    return { provider: "twilio", number: `+${digits}` };
  }
  return null;
}

export function buildSemaphoreBody(
  apiKey: string,
  number: string,
  message: string,
  senderName: string
): URLSearchParams {
  const body = new URLSearchParams({ apikey: apiKey, number, message });
  if (senderName) body.set("sendername", senderName);
  return body;
}

/** `from` is either a phone number or a Messaging Service SID ("MG..."). */
export function buildTwilioBody(to: string, message: string, from: string): URLSearchParams {
  return new URLSearchParams({
    To: to,
    Body: message,
    ...(from.startsWith("MG") ? { MessagingServiceSid: from } : { From: from }),
  });
}

function readParam(param: { value(): string }): string {
  try {
    return param.value();
  } catch {
    return "";
  }
}

function smsSwitchedOn(): boolean {
  try {
    return smsEnabled.value();
  } catch {
    return false;
  }
}

function semaphoreConfigured(): boolean {
  return Boolean(readParam(semaphoreApiKey));
}

function twilioConfigured(): boolean {
  return Boolean(readParam(twilioAccountSid) && readParam(twilioAuthToken) && readParam(twilioFrom));
}

/** True when at least one SMS provider is set up. Never throws. */
export function isSmsConfigured(): boolean {
  return smsSwitchedOn() && (semaphoreConfigured() || twilioConfigured());
}

async function sendViaSemaphore(number: string, message: string): Promise<boolean> {
  const response = await fetch(SEMAPHORE_URL, {
    method: "POST",
    body: buildSemaphoreBody(readParam(semaphoreApiKey), number, message, readParam(smsSenderName)),
    signal: AbortSignal.timeout(15_000),
  });
  // Success is an array of queued messages; validation errors come back as an object.
  const result: unknown = await response.json().catch(() => null);
  if (
    response.ok &&
    Array.isArray(result) &&
    result.length > 0 &&
    result.every((m) => m?.status !== "Failed" && m?.status !== "Refunded")
  ) {
    return true;
  }
  console.error("SMS rejected by Semaphore:", { status: response.status, result });
  return false;
}

async function sendViaTwilio(number: string, message: string): Promise<boolean> {
  const sid = readParam(twilioAccountSid);
  const auth = Buffer.from(`${sid}:${readParam(twilioAuthToken)}`).toString("base64");
  const response = await fetch(`${TWILIO_API}/${encodeURIComponent(sid)}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}` },
    body: buildTwilioBody(number, message, readParam(twilioFrom)),
    signal: AbortSignal.timeout(15_000),
  });
  if (response.ok) return true;
  const result: unknown = await response.json().catch(() => null);
  console.error("SMS rejected by Twilio:", { status: response.status, result });
  return false;
}

/** Returns true only when the provider accepted the message. Never throws. */
export async function sendSms(phone: string, message: string): Promise<boolean> {
  try {
    if (!smsSwitchedOn()) {
      console.log("SMS switched off, skipping SMS");
      return false;
    }
    const route = routeSms(phone);
    if (!route) {
      console.log("Number can't receive texts, skipping SMS");
      return false;
    }
    if (route.provider === "semaphore" && !semaphoreConfigured()) {
      console.log("Semaphore not configured, skipping SMS");
      return false;
    }
    if (route.provider === "twilio" && !twilioConfigured()) {
      console.log("Twilio not configured, skipping SMS");
      return false;
    }

    const delivered =
      route.provider === "semaphore"
        ? await sendViaSemaphore(route.number, message)
        : await sendViaTwilio(route.number, message);
    if (delivered) console.log(`SMS queued via ${route.provider}`);
    return delivered;
  } catch (error) {
    console.error("Failed to send SMS:", error);
    return false;
  }
}
