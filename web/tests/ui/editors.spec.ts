import { test } from "../support/test";
import { expect } from "@playwright/test";

test("artist preview follows name and bio edits", async ({ page }) => {
  await page.goto("/admin/artists/edit/new");
  await page.getByPlaceholder("Name", { exact: true }).fill("Mira Das");
  await page.getByPlaceholder("Bio").fill("**Sitar** player");
  await expect(page.getByRole("heading", { name: "Mira Das" })).toBeVisible();
  await expect(page.locator("main strong")).toHaveText("Sitar");
});

test("venue preview links the entered address to the map", async ({ page }) => {
  await page.goto("/admin/venues/edit/new");
  await page.getByPlaceholder("Name", { exact: true }).fill("Rose Hall");
  await page.getByPlaceholder("Street").fill("15 Oak Avenue");
  await expect(page.getByRole("main")).toContainText("Rose Hall, 15 Oak Avenue");
  await expect(page.locator('main a[href^="https://maps.google.com"]')).toHaveAttribute("href", /Oak/);
});

for (const editor of ["artists", "concerts"]) {
  for (const source of ["/images/logo.png", "/upload/artist-anita-rao.png"]) {
    const name = source.split("/").pop()!;
    test(`${editor} uploads ${name} at 800x600 and displays the preview`, async ({ page }) => {
      await page.route("**/upload", route => route.fulfill({ json: { path: "/test-photo.png" } }));
      const photo = await page.request.get(source);
      await expect(photo).toBeOK();
      const buffer = await photo.body();
      expect(buffer.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      await page.route("**/upload/test-photo.png", route => route.fulfill({ body: buffer, contentType: "image/png" }));
      await page.goto(`/admin/${editor}/edit/new`);
      const posted = page.waitForRequest(r => r.url().endsWith("/upload") && r.method() === "POST");
      const input = page.locator('main input[type="file"]');
      await expect(input).toHaveAttribute("accept", /\.png/);
      await input.setInputFiles({ name, mimeType: "image/png", buffer });
      const request = await posted;
      expect(request.headers().authorization).toBe("Bearer test-only");
      expect(request.headers()["content-type"]).toContain("multipart/form-data");
      const form = await new Response(new Uint8Array(request.postDataBuffer()!), {
        headers: { "Content-Type": request.headers()["content-type"] },
      }).formData();
      const file = form.get("file") as File;
      expect(file.name).toBe(name);
      const image = Buffer.from(await file.arrayBuffer());
      // Width and height are the first two fields of a PNG's IHDR chunk.
      expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([800, 600]);
      await expect(page.locator('main img[src$="/upload/test-photo.png"]').first()).toBeVisible();
    });
  }
}
