import type { Page } from "@playwright/test";

import { expect, link, listing, reply, test } from "./fixtures";

const POST = "/posts/reddit.com/c/Astronomy/comments/623698779";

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

test("collapses AutoModerator only when asked to", async ({ page, reddit }) => {
  reddit.comments = [
    reply("c1", "Please read the rules.", { author: "AutoModerator" }),
    reply("c2", "Find a dark spot."),
  ];
  const rules = page.getByText("Please read the rules.");

  await page.goto(POST);
  await expect(rules).toBeVisible();

  await toggle(page, "/settings/general", "Collapse AutoModerator");
  await page.goto(POST);
  await expect(page.getByText("Find a dark spot.")).toBeVisible();
  await expect(rules).toBeHidden();

  // It can still be opened
  await page.getByText("AutoModerator").first().click();
  await expect(rules).toBeVisible();
});

test("remembers collapsed child comments per subreddit", async ({
  page,
  reddit,
}) => {
  await page.goto("/settings/general");
  await page.locator("ion-item", { hasText: "Collapse Threads" }).click();
  await page.getByRole("button", { name: "Remember Subreddit" }).click();

  const depths = () =>
    reddit.requests
      .map((r) => new URL(r.url()))
      .filter((url) => url.pathname.includes("/comments/"))
      .map((url) => url.searchParams.get("depth"));

  await page.goto(POST);
  await expect(page.getByText("Take binoculars too.")).toBeVisible();
  const full = depths().at(-1);

  await page.getByRole("button", { name: "More options" }).last().click();
  await page.getByRole("button", { name: "Collapse Child Comments" }).click();
  await expect.poll(() => depths().at(-1)).not.toBe(full);
  const collapsed = depths().at(-1);
  await page.waitForTimeout(300);

  await page.goto(POST);
  await expect(page.getByText("Find a dark spot")).toBeVisible();
  expect(depths().at(-1)).toBe(collapsed);
});

test("marks where each page of a feed ends", async ({ page, reddit }) => {
  reddit.routes.set("/hot", (url) =>
    url.searchParams.get("after")
      ? listing(manyPosts(30, 2))
      : listing(manyPosts(30), "t3_next"),
  );
  reddit.routes.set("/best", reddit.routes.get("/hot")!);
  await toggle(page, "/settings/appearance", "Show Page Endings");

  await page.goto("/posts/reddit.com/home");
  await expect(page.getByText("Post 1-0", { exact: true })).toBeVisible();
  await page.getByText("Post 1-0", { exact: true }).hover();
  await expect(async () => {
    await page
      .locator(".virtual-scroller")
      .last()
      .evaluate((el) => el.scrollBy(0, 400));
    await expect(page.getByText("Page 1", { exact: true })).toBeVisible({
      timeout: 200,
    });
  }).toPass();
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

test("switches to dark mode on a schedule", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("appearance--dark-use-system", "false");
    localStorage.setItem(
      "appearance--dark-schedule",
      JSON.stringify({ enabled: true, from: "20:00", to: "07:00" }),
    );
  });
  const html = page.locator("html");

  await page.clock.install({ time: new Date(2024, 0, 15, 19, 59, 30) });
  await page.goto("/settings/appearance/theme");
  await expect(page.getByLabel("From")).toHaveValue("20:00");
  await expect(html).not.toHaveClass(/ion-palette-dark/);
  await page.clock.runFor(60_000);
  await expect(html).toHaveClass(/ion-palette-dark/);
});

test("can open a multireddit by default", async ({ page, reddit }) => {
  reddit.routes.set("/api/multi/mine", () => [
    {
      kind: "LabeledMulti",
      data: {
        name: "space",
        display_name: "Space",
        path: "/user/luna/m/space",
        owner: "luna",
        subreddits: [{ name: "Astronomy" }],
      },
    },
  ]);
  await page.goto("/settings/general");
  await page.locator("ion-item", { hasText: "Default Feed" }).click();
  await page.getByRole("button", { name: "Multireddit" }).click();
  await page.getByRole("button", { name: "Space" }).click();
  await expect(
    page.locator("ion-item", { hasText: "Default Feed" }),
  ).toContainText("Space");
  await page.waitForTimeout(300);

  await page.goto("/");
  await expect(page).toHaveURL(/\/m\/luna\/space$/);
});
