import { expect } from "@playwright/test";
import { operations } from "../../persisted-query-manifest.json";
import { test } from "./fixtures";

for (const [resource, name, query] of [
  ["artists", "Anita Rao", "searchArtists"],
  ["venues", "Lotus Hall", "searchVenues"],
] as const) {
  test(`admin can unpublish and republish ${resource}`, async ({ page, request }) => {
    const path = "/admin/" + resource;
    const main = page.getByRole("main");
    const row = main.getByRole("listitem").filter({ hasText: name });
    const publish = main.getByRole("checkbox");
    const operation = operations.find(op => op.name === query)!;

    async function checkVisibility(published: boolean) {
      for (const role of ["anonymous", "member", "admin"]) {
        const token = role === "anonymous" ? null : await (await request.get("/test-session/" + role)).text();
        const response = await request.post("http://127.0.0.1:19877/graphql", {
          headers: token ? { authorization: "Bearer " + token } : {},
          data: {
            operationName: query,
            extensions: { persistedQuery: { version: 1, sha256Hash: operation.id } },
            variables: { search: name },
          },
        });
        await expect(response).toBeOK();
        const result = await response.json();
        expect(result.errors).toBeUndefined();
        const expected = published || role === "admin" ? [expect.objectContaining({ name, publish: published })] : [];
        expect(result.data[resource], role).toEqual(expected);
      }
    }

    await page.goto(path);
    await checkVisibility(true);
    for (const state of [false, true]) {
      await row.getByRole("link", { name: "Edit" }).click();
      await expect(publish).toBeChecked({ checked: !state });
      await publish.setChecked(state);
      await main.getByRole("button", { name: "Save" }).click();
      await expect(page).toHaveURL(path);
      await page.reload();
      await expect(row).toBeVisible();
      await checkVisibility(state);
    }
  });
}
