import { defineBoolean, defineSecret, defineString } from "firebase-functions/params";

/** Master switch for every text. Off until SMS_ENABLED=true is set in the functions .env. */
export const smsEnabled = defineBoolean("SMS_ENABLED", { default: false });

/** Semaphore (semaphore.co) API key, for Philippine numbers. Empty disables them. */
export const semaphoreApiKey = defineSecret("SEMAPHORE_API_KEY");

/**
 * Registered Semaphore sender name shown to the guest (max 11 characters).
 * Empty uses Semaphore's default sender.
 */
export const smsSenderName = defineString("SMS_SENDER_NAME", { default: "" });

/** Twilio account SID, for every non-Philippine number. Empty disables them. */
export const twilioAccountSid = defineString("TWILIO_ACCOUNT_SID", { default: "" });

/** Twilio auth token for `twilioAccountSid`. */
export const twilioAuthToken = defineSecret("TWILIO_AUTH_TOKEN");

/** Twilio number (E.164, e.g. "+14155550123") or Messaging Service SID ("MG...") to send from. */
export const twilioFrom = defineString("TWILIO_FROM", { default: "" });
