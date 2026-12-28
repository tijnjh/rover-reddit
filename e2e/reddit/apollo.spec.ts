import type { Page } from "@playwright/test";

import { expect, link, listing, test } from "./fixtures";

async function toggle(page: Page, path: string, label: string) {
  await page.goto(path);
  await page.locator("ion-toggle", { hasText: label }).click();
  await expect(page.locator("ion-toggle", { hasText: label })).toHaveJSProperty(
    "checked",
    true,
  );
  // Settings are written to IndexedDB in the background
  await page.waitForTimeout(300);
}

function manyPosts(count: number, page = 1) {
  return Array.from({ length: count }, (_, i) =>
    link({ id: `p${page}x${i}`, title: `Post ${page}-${i}` }),
  );
}

test("labels profile totals as karma", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.getByText("Comment Karma")).toBeVisible();
  await page.getByText("Post Karma").click();
  await expect(page.getByText("4,293 Total Karma")).toBeVisible();
});

test("hides the tab bar while scrolling down", async ({ page, reddit }) => {
  reddit.posts = manyPosts(40);
  const tabBar = page.locator("ion-tab-bar");
  const scroll = (by: number) =>
    page
      .locator(".virtual-scroller")
      .last()
      .evaluate(async (el, by) => {
        for (let i = 0; i < 5; i++) {
          el.scrollBy(0, by / 5);
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
      }, by);

  await toggle(page, "/settings/general", "Hide Bars on Scroll");
  await page.goto("/posts/reddit.com/home");
  await expect(page.getByText("Post 1-0", { exact: true })).toBeVisible();

  await scroll(500);
  await expect(tabBar).toBeHidden();
  await scroll(-200);
  await expect(tabBar).toBeVisible();

  await scroll(500);
  await expect(tabBar).toBeHidden();
  await page
    .locator("[role=link], a", { hasText: /^Post 1-/ })
    .nth(5)
    .click();
  await expect(page).toHaveURL(/comments/);
  await expect(tabBar).toBeVisible();
});

test("searches saved items, including ones not loaded yet", async ({
  page,
  reddit,
}) => {
  reddit.routes.set("/user/luna/saved", (url) =>
    url.searchParams.get("after")
      ? listing([link({ id: "deep", title: "Volcano on Io" })])
      : listing(manyPosts(50), "t3_next"),
  );
  await page.goto("/profile/reddit.com/u/luna/saved");
  await expect(page.getByText("Post 1-0", { exact: true })).toBeVisible();

  await page.getByPlaceholder("Search Saved").fill("volcano");
  await expect(page.getByText("Volcano on Io")).toBeVisible();
  await expect(page.getByText("Post 1-0", { exact: true })).toHaveCount(0);

  await page.getByPlaceholder("Search Saved").fill("");
  await expect(page.getByText("Post 1-0", { exact: true })).toBeVisible();
});
