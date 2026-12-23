import { defineSecret, defineString } from "firebase-functions/params";

/** Gmail address that sends the emails. Empty disables email sending. */
export const gmailUser = defineString("GMAIL_USER", { default: "" });

/** Google app password for `gmailUser` (requires 2-step verification). */
export const gmailAppPassword = defineSecret("GMAIL_APP_PASSWORD");

/** Public site address, used for the "Change your RSVP" link. */
export const siteUrl = defineString("SITE_URL", {
  default: "https://your-firebase-project-id.web.app",
});
