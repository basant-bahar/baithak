import { test } from "../support/test";
import { expect } from "@playwright/test";

import { id } from "./ids.json";
import { year } from "../support/reference.cjs";

const pages: Record<string, string> = {
  "/": "Evening Ragas",
  "/signin": "Sign in",
  "/signup": "Sign up",
  "/about": "About us",
  "/about/contact-us/email": "ContactUs email",
  "/about/history": "Your organization history",
  "/about/featured-artists/ab": "Anita Rao",
  [`/about/past-concerts/${year}`]: "Past Concerts",
  [`/artists/${id}`]: "Anita Rao",
  [`/concerts/${id}`]: "Evening Ragas",
  "/concerts/calendar": "Anita Rao",
  [`/concerts/rsvp/${id}`]: "RSVP for",
  "/memberships/info": "Your membership info page",
  "/memberships/manage": "Manage Membership",
  "/privacy-policy": "Your Privacy Policy",
  "/subscriptions": "Mailing List",
  "/admin/advisory": "Advisory",
  "/admin/artists": "Anita Rao",
  "/admin/authUsers": "Anita",
  "/admin/concerts": "Evening Ragas",
  "/admin/memberships": "Anita",
  "/admin/memberships/expiry-notifications": "Send membership expiry notifications",
  [`/admin/memberships/payment/${id}`]: "Past Payments",
  "/admin/notifications": "Concert news",
  [`/admin/notifications/email/${id}`]: "Send Concert Notification Email",
  [`/admin/notifications/view/${id}`]: "Concert news",
  "/admin/rsvps": "Evening Ragas",
  "/admin/subscriptions": "admin@example.test",
  "/admin/venues": "Lotus Hall",
};

for (const [path, text] of Object.entries(pages)) {
  test(path, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("main")).toContainText(text);
  });
}

for (const [resource, heading] of Object.entries({
  artists: "Artist", authUsers: "User", concerts: "Concert", memberships: "Membership",
  notifications: "Notification", subscriptions: "Subscription", venues: "Venue",
})) {
  for (const record of ["new", id]) {
    test(`/admin/${resource}/edit/${record}`, async ({ page }) => {
      await page.goto(`/admin/${resource}/edit/${record}`);
      await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    });
  }
}
