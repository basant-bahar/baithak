import type { Page } from "@playwright/test";

// The Clerk stub defaults to admin. Set the role before the first navigation.
export function setSession(page: Page, role: "member" | "signedOut") {
  return page.addInitScript(key => localStorage.setItem(key, "1"), role);
}
