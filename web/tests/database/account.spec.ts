import { test } from "./fixtures";
import { setSession } from "../support/session";
import { expect } from "@playwright/test";
import { operations } from "../../persisted-query-manifest.json";

test("member login syncs the account, then self-service changes persist", async ({ page, request }) => {
  await setSession(page, "member");
  await page.goto("/signin?redirectUrl=/memberships/manage");
  await page.getByRole("link", { name: "Continue sign in" }).click();
  await expect(page).toHaveURL("/memberships/manage");
  const main = page.getByRole("main");
  await expect(main).toContainText("Create Membership");
  await expect(page.getByPlaceholder("Email address")).toHaveValue("member@example.test");
  await expect(page.getByPlaceholder("Email address")).toBeDisabled();
  await main.getByText("Terms and Conditions", { exact: true }).click();
  await expect(main.getByRole("heading", { name: "Terms and Conditions of Membership" })).toBeVisible();
  const type = main.getByRole("combobox");
  await type.selectOption("Family");
  await page.getByPlaceholder("Spouse Email").fill("family@example.test");
  const save = main.getByRole("button", { name: "Save" });
  await save.click();
  await expect(main).toContainText("Manage Membership");
  await page.reload();
  await expect(type).toHaveValue("Family");
  await expect(type).toBeDisabled();
  await expect(page.getByPlaceholder("Spouse Email")).toHaveValue("family@example.test");
  await page.getByPlaceholder("Spouse Email").fill("updated@example.test");
  const update = page.waitForResponse(r => r.request().postData()?.includes("updateMembership") ?? false);
  await save.click();
  expect((await (await update).json()).data.updateMembership.id).toBeTruthy();
  await page.reload();
  await expect(page.getByPlaceholder("Spouse Email")).toHaveValue("updated@example.test");

  // The seed also contains Asha's membership. The same list query an admin
  // uses must return only this member's record when issued with their token.
  const operation = operations.find(op => op.name === "searchMembership")!;
  const token = await (await request.get("/test-session/member")).text();
  const response = await request.post("http://127.0.0.1:19877/graphql", {
    headers: { authorization: "Bearer " + token },
    data: {
      operationName: operation.name,
      extensions: { persistedQuery: { version: 1, sha256Hash: operation.id } },
      variables: { search: "%%" },
    },
  });
  const result = await response.json();
  expect(result.errors).toBeUndefined();
  expect(result.data.memberships).toHaveLength(1);
  expect(result.data.memberships[0].authUser.email).toBe("member@example.test");
});

for (const role of ["anonymous", "member"] as const) {
  test(`Exograph denies venue creation for ${role} requests`, async ({ request }) => {
    const token = role === "member" ? await (await request.get("/test-session/member")).text() : null;
    const operation = operations.find(op => op.name === "createVenue")!;
    const response = await request.post("http://127.0.0.1:19877/graphql", {
      headers: token ? { authorization: "Bearer " + token } : {},
      data: {
        operationName: operation.name,
        extensions: { persistedQuery: { version: 1, sha256Hash: operation.id } },
        variables: {
          data: { name: "Private Hall", street: "1 Main", city: "Palo Alto", state: "CA", zip: "94301", publish: true },
        },
      },
    });
    const result = await response.json();
    expect(result.data?.createVenue).toBeFalsy();
    expect(result.errors[0].message).toMatch(/not authorized|unauthorized|authorization/i);
  });
}
