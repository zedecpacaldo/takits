import { test } from "node:test";
import assert from "node:assert/strict";
import { renderConfirmationEmail, renderCoupleNotificationEmail, renderReminderEmail } from "./templates";
import type { EmailContext, EmailParty, EmailWedding } from "./types";

const wedding: EmailWedding = {
  coupleNames: "Alex & Jamie",
  date: new Date("2027-10-16T15:00:00+08:00"),
  venue: "The Peninsula Manila",
  venueAddress: "Makati City",
  ceremonyVenue: "St. Peter Church",
  ceremonyAddress: "Quezon City",
  rsvpDeadline: "2026-12-20",
};

const attendingParty: EmailParty = {
  inviteName: "Ana Cruz",
  role: "guest",
  reservedSeats: 3,
  attending: true,
  additionalGuests: ["Ben Cruz", ""],
};

interface Overrides {
  siteUrl?: string;
  party?: Partial<EmailParty>;
  wedding?: Partial<EmailWedding>;
}

function ctx(overrides: Overrides = {}): EmailContext {
  return {
    wedding: { ...wedding, ...overrides.wedding },
    party: { ...attendingParty, ...overrides.party },
    siteUrl: overrides.siteUrl ?? "https://example.com/",
  };
}

test("attending confirmation: subject and party list", () => {
  const { subject, html } = renderConfirmationEmail(ctx(), "new");
  assert.equal(subject, "You're confirmed — Alex & Jamie's Wedding");
  assert.ok(html.includes("Ana Cruz"));
  assert.ok(html.includes("Ben Cruz"));
  assert.ok(html.includes("Guest (name not provided)"), "unnamed additional guest is labelled");
  assert.ok(!html.includes("Guest 3"));
  assert.ok(html.includes("3 of 3 seats reserved"));
});

test("attending confirmation: date, time, venues, arrival, links", () => {
  const { html } = renderConfirmationEmail(ctx(), "new");
  assert.ok(html.includes("Saturday, October 16, 2027"));
  assert.ok(html.includes("3:00 PM"));
  assert.ok(html.includes("<strong>Ceremony:</strong>"));
  assert.ok(html.includes("<strong>Reception:</strong>"));
  assert.ok(html.includes("St. Peter Church"));
  assert.ok(html.includes("The Peninsula Manila"));
  assert.ok(html.includes("https://www.google.com/maps/search/?api=1&amp;query="));
  assert.ok(html.includes("2:00 pm"));
  assert.ok(html.includes("Unplugged Ceremony"));
  assert.ok(html.includes("December 20, 2026"));
  assert.ok(html.includes('href="https://example.com/?page=rsvp"'));
});

test("single venue when no ceremony venue is set", () => {
  const { html } = renderConfirmationEmail(
    ctx({ wedding: { ceremonyVenue: undefined, ceremonyAddress: undefined } }),
    "new"
  );
  assert.ok(html.includes("<strong>Venue:</strong>"));
  assert.ok(!html.includes("<strong>Ceremony:</strong>"));
  assert.ok(!html.includes("<strong>Reception:</strong>"));
});

test("dress code follows the invite role", () => {
  const guest = renderConfirmationEmail(ctx(), "new").html;
  assert.ok(guest.includes("semi-formal"));
  assert.ok(!guest.includes("Barong Tagalog"));

  const sponsor = renderConfirmationEmail(ctx({ party: { role: "sponsor" } }), "new").html;
  assert.ok(sponsor.includes("Barong Tagalog"));
  assert.ok(!sponsor.includes("semi-formal"));
});

test("no deadline: footer invites updates any time", () => {
  const { html } = renderConfirmationEmail(ctx({ wedding: { rsvpDeadline: "" } }), "new");
  assert.ok(html.includes("you can update your RSVP any time"));
});

test("not attending confirmation is short and has no event details", () => {
  const { subject, html } = renderConfirmationEmail(
    ctx({ party: { attending: false, additionalGuests: [] } }),
    "new"
  );
  assert.equal(subject, "Thank you for letting us know — Alex & Jamie");
  assert.ok(html.includes("Ana Cruz"));
  assert.ok(!html.includes("Peninsula"));
  assert.ok(!html.includes("Dress Code"));
  assert.ok(!html.includes("Arrival"));
  assert.ok(!html.includes("Unplugged Ceremony"));
  assert.ok(html.includes("?page=rsvp"));
});

test("updated RSVP subject, both attending and not attending", () => {
  const attending = renderConfirmationEmail(ctx(), "updated");
  assert.equal(attending.subject, "Your RSVP has been updated — Alex & Jamie");
  assert.ok(attending.html.includes("Peninsula"));

  const declined = renderConfirmationEmail(
    ctx({ party: { attending: false, additionalGuests: [] } }),
    "updated"
  );
  assert.equal(declined.subject, "Your RSVP has been updated — Alex & Jamie");
  assert.ok(!declined.html.includes("Peninsula"));
});

test("guest-supplied text is escaped", () => {
  const { html } = renderConfirmationEmail(
    ctx({ party: { inviteName: "<script>alert(1)</script>", additionalGuests: ["<img src=x>"] } }),
    "new"
  );
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img src=x>"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
});

test("reminder: subject, party, event details, reply footer", () => {
  const { subject, html } = renderReminderEmail(ctx());
  assert.equal(subject, "One week to go — Alex & Jamie's Wedding");
  assert.ok(html.includes("Ana Cruz"));
  assert.ok(html.includes("Saturday, October 16, 2027"));
  assert.ok(html.includes("<strong>Ceremony:</strong>"));
  assert.ok(html.includes("at 3:00 PM"));
  assert.ok(html.includes("2:00 pm"));
  assert.ok(html.includes("semi-formal"));
  assert.ok(html.includes("reply to this email"));
});

test("reminder: sponsors get the sponsor dress code", () => {
  const { html } = renderReminderEmail(ctx({ party: { role: "sponsor" } }));
  assert.ok(html.includes("Barong Tagalog"));
  assert.ok(!html.includes("semi-formal"));
});

test("reminder: guest text is escaped", () => {
  const { html } = renderReminderEmail(ctx({ party: { inviteName: "<b>Ana</b>" } }));
  assert.ok(!html.includes("<b>Ana</b>"));
  assert.ok(html.includes("&lt;b&gt;Ana&lt;/b&gt;"));
});

test("couple notification: new attending RSVP", () => {
  const { subject, html } = renderCoupleNotificationEmail({
    inviteName: "Ana Cruz",
    attending: true,
    additionalAttending: 2,
    email: "ana@example.com",
    phone: "+639171234567",
    isUpdate: false,
  });
  assert.equal(subject, "New RSVP: Ana Cruz");
  assert.ok(html.includes("will be attending with 2 additional guests"));
  assert.ok(html.includes("<strong>Total attending:</strong> 3"));
  assert.ok(html.includes("ana@example.com"));
  assert.ok(html.includes("+639171234567"));
});

test("couple notification: singular guest, party names, admin button", () => {
  const { html } = renderCoupleNotificationEmail({
    inviteName: "Ana Cruz",
    attending: true,
    additionalAttending: 1,
    additionalNames: ["Ben Cruz"],
    isUpdate: false,
    siteUrl: "https://example.com/",
    couple: "Alex & Jamie",
  });
  assert.ok(html.includes("with 1 additional guest."));
  assert.ok(html.includes("<strong>Party:</strong> Ana Cruz, Ben Cruz"));
  assert.ok(html.includes('href="https://example.com/admin"'));
  assert.ok(html.includes("https://example.com/images/brand/monogram-email.png"));
});

test("branding: monogram header, sign-off, preheader and buttons", () => {
  const { html } = renderConfirmationEmail(ctx(), "new");
  assert.ok(html.includes("https://example.com/images/brand/monogram-email.png"));
  assert.ok(html.includes("With love,"));
  assert.ok(html.includes("Change my RSVP"));
  assert.ok(html.includes("display: none"), "hidden preheader present");
});

test("calendar link: Manila start time in UTC, only when a date is set", () => {
  const { html } = renderConfirmationEmail(ctx(), "new");
  assert.ok(html.includes("Add to calendar"));
  assert.ok(html.includes("dates=20271016T070000Z/20271016T130000Z"));
  assert.ok(html.includes("calendar.google.com/calendar/render?action=TEMPLATE"));

  const reminder = renderReminderEmail(ctx());
  assert.ok(reminder.html.includes("Add to calendar"));

  const undated = renderConfirmationEmail(ctx({ wedding: { date: null } }), "new");
  assert.ok(!undated.html.includes("Add to calendar"));

  const declined = renderConfirmationEmail(
    ctx({ party: { attending: false, additionalGuests: [] } }),
    "new"
  );
  assert.ok(!declined.html.includes("Add to calendar"));
});

test("couple notification: updated, not attending, no contact details", () => {
  const { subject, html } = renderCoupleNotificationEmail({
    inviteName: "Ana Cruz",
    attending: false,
    additionalAttending: 0,
    isUpdate: true,
  });
  assert.equal(subject, "Updated RSVP: Ana Cruz");
  assert.ok(html.includes("will not be able to attend"));
  assert.ok(!html.includes("Email:"));
  assert.ok(!html.includes("Phone:"));
});

test("couple notification: contact details are escaped", () => {
  const { html } = renderCoupleNotificationEmail({
    inviteName: "A<b>",
    attending: true,
    additionalAttending: 0,
    email: "a<i>@x.com",
    phone: "+63<u>917",
    isUpdate: false,
  });
  assert.ok(!html.includes("<i>"));
  assert.ok(html.includes("a&lt;i&gt;@x.com"));
  assert.ok(!html.includes("<b>"));
  assert.ok(html.includes("A&lt;b&gt;"));
  assert.ok(!html.includes("<u>"));
  assert.ok(html.includes("+63&lt;u&gt;917"));
});

test("role badge: party panel shows Guest or Sponsor, couple notice shows it when set", () => {
  const guest = renderConfirmationEmail(ctx(), "new").html;
  assert.ok(guest.includes(">Guest</span>"));
  assert.ok(!guest.includes(">Sponsor</span>"));

  const sponsor = renderConfirmationEmail(ctx({ party: { role: "sponsor" } }), "new").html;
  assert.ok(sponsor.includes(">Sponsor</span>"));
  assert.ok(renderReminderEmail(ctx({ party: { role: "sponsor" } })).html.includes(">Sponsor</span>"));

  const notice = renderCoupleNotificationEmail({
    inviteName: "Ana Cruz",
    attending: true,
    role: "sponsor",
    additionalAttending: 0,
    isUpdate: false,
  });
  assert.ok(notice.html.includes(">Sponsor</span>"));

  const noRole = renderCoupleNotificationEmail({
    inviteName: "Ana Cruz",
    attending: false,
    additionalAttending: 0,
    isUpdate: false,
  });
  assert.ok(!noRole.html.includes(">Guest</span>"));
  assert.ok(!noRole.html.includes(">Sponsor</span>"));
});
