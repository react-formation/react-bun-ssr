import { expect, test } from "@playwright/test";

test.describe("Framework transitions", () => {
  test("preserves SSR language during hydration and updates it on soft navigation and history", async ({ page, request }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error") errors.push(message.text());
    });
    for (const language of ["fr", "en"]) {
      const response = await request.get(`/framework-test/language/${language}`);
      expect(response.ok()).toBe(true);
      expect(await response.text()).toContain(`<html lang="${language}">`);
    }

    await page.goto("/framework-test/language/fr");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByRole("heading", { name: "Bonjour" })).toBeVisible();
    await page.getByRole("button", { name: "Hydrated 0" }).click();
    await expect(page.getByRole("button", { name: "Hydrated 1" })).toBeVisible();
    await page.evaluate(() => { (window as typeof window & { languageProbe?: boolean }).languageProbe = true; });

    await page.getByRole("link", { name: "English", exact: true }).click();
    await expect(page).toHaveURL(/\/language\/en$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Hello", exact: true })).toBeVisible();
    await page.goBack();
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await page.goForward();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("link", { name: "Français", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await page.getByRole("link", { name: "Default language", exact: true }).click();
    await expect(page).toHaveURL(/\/language\/default$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(await page.evaluate(() => (window as typeof window & { languageProbe?: boolean }).languageProbe)).toBe(true);
    expect(errors).toEqual([]);
  });

  test("restores route content on back/forward navigation", async ({ page }) => {
    await page.goto("/framework-test");

    await page.click("#link-head-a");
    await expect(page).toHaveURL(/\/framework-test\/head-a$/);
    await expect(page.getByRole("heading", { name: "Head A" })).toBeVisible();

    await page.click("#go-head-b");
    await expect(page).toHaveURL(/\/framework-test\/head-b$/);
    await expect(page.getByRole("heading", { name: "Head B" })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/framework-test\/head-a$/);
    await expect(page.getByRole("heading", { name: "Head A" })).toBeVisible();

    await page.goForward();
    await expect(page).toHaveURL(/\/framework-test\/head-b$/);
    await expect(page.getByRole("heading", { name: "Head B" })).toBeVisible();
  });

  test("hard-navigates when the transition response is malformed", async ({ page }) => {
    await page.goto("/framework-test");
    await page.evaluate(() => {
      (window as typeof window & { __rbssrProbe?: string }).__rbssrProbe = "alive";
    });

    await page.route("**/__rbssr/transition?*", async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.searchParams.get("to") === "/framework-test/head-a") {
        await route.fulfill({
          status: 200,
          contentType: "application/x-ndjson",
          body: "not-valid-ndjson",
        });
        return;
      }

      await route.continue();
    });

    await page.click("#link-head-a");
    await expect(page).toHaveURL(/\/framework-test\/head-a$/);
    await expect(page.getByRole("heading", { name: "Head A" })).toBeVisible();
    await expect(page.evaluate(() => (window as typeof window & { __rbssrProbe?: string }).__rbssrProbe ?? null)).resolves.toBeNull();
  });

  test("reuses the prefetched transition payload on click", async ({ page }) => {
    const transitionRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/__rbssr/transition")) {
        transitionRequests.push(request.url());
      }
    });

    await page.goto("/framework-test");
    await page.locator("#prefetch-head-b").hover();

    await expect
      .poll(() => transitionRequests.filter((url) => url.includes("to=%2Fframework-test%2Fhead-b")).length)
      .toBe(1);

    await page.click("#prefetch-head-b");
    await expect(page).toHaveURL(/\/framework-test\/head-b$/);
    await expect(page.getByRole("heading", { name: "Head B" })).toBeVisible();

    await expect
      .poll(() => transitionRequests.filter((url) => url.includes("to=%2Fframework-test%2Fhead-b")).length)
      .toBe(1);
  });

  test("hard-navigates for cross-origin links", async ({ page }) => {
    await page.goto("/framework-test");
    await page.evaluate(() => {
      (window as typeof window & { __rbssrProbe?: string }).__rbssrProbe = "alive";
    });

    await page.click("#cross-origin-link");
    await expect(page).toHaveURL(/http:\/\/localhost:\d+\/framework-test\/head-a$/);
    await expect(page.getByRole("heading", { name: "Head A" })).toBeVisible();
    await expect(page.evaluate(() => (window as typeof window & { __rbssrProbe?: string }).__rbssrProbe ?? null)).resolves.toBeNull();
  });
});
