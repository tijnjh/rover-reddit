import { expect, test } from "./fixtures";

test("opens a post and collapses and expands replies", async ({ page }) => {
  await page.goto("/posts/reddit.com/home");
  await page.getByText("Observing the night sky", { exact: true }).click();
  const reply = page.getByText("Take binoculars too.");
  await expect(reply).toBeVisible();
  await page.getByText("Find a dark spot away from city lights.").click();
  await expect(reply).toBeHidden();
  await page.getByText("orion", { exact: true }).click();
  await expect(reply).toBeVisible();
});

test("uses Reddit's Home, rising and time-limited controversial orders", async ({
  page,
}) => {
  await page.goto("/posts/reddit.com/home");
  await expect(page.getByText("Observing the night sky")).toBeVisible();
  for (const [label, path] of [
    ["Best", "/best"],
    ["Rising", "/rising"],
    ["Controversial", "/controversial?t=week"],
  ] as const) {
    await page.getByRole("button", { name: "Change sort" }).click();
    const requested = page.waitForRequest((request) =>
      request.url().includes("/_reddit/api" + path),
    );
    await page.getByRole("button", { name: label, exact: true }).click();
    if (label === "Controversial")
      await page.getByRole("button", { name: "Week", exact: true }).click();
    await requested;
  }
});

test("respects a suggested Q&A sort and lets readers override it", async ({
  page,
  reddit,
}) => {
  reddit.posts[0]!.data.suggested_sort = "qa";
  const comments = (sort: string) =>
    page.waitForRequest(
      (request) =>
        request.url().includes("/comments/abc123?") &&
        new URL(request.url()).searchParams.get("sort") === sort,
    );
  const initial = comments("qa");
  await page.goto("/posts/reddit.com/c/Astronomy/comments/623698779");
  await initial;
  await page.getByRole("button", { name: "Change sort" }).click();
  const next = comments("top");
  await page.getByRole("button", { name: "Top", exact: true }).click();
  await next;
});

test("recognizes subreddit and profile mentions and preserves external URLs", async ({
  page,
  reddit,
}) => {
  reddit.posts[0]!.data.selftext =
    "See r/space and u/sky-watch. [External](https://example.com/r/space)";
  await page.goto("/posts/reddit.com/c/Astronomy/comments/623698779");
  await expect(page.getByRole("link", { name: "u/sky-watch" })).toHaveAttribute(
    "href",
    "https://reddit.com/u/sky-watch",
  );
  await expect(page.getByRole("link", { name: "External" })).toHaveAttribute(
    "href",
    "https://example.com/r/space",
  );
  await page.getByRole("link", { name: "r/space" }).click();
  await expect(page).toHaveURL(/\/c\/space$/);
});

test("the Jump Bar selects the remaining letters for Go and accepts direct names", async ({
  page,
}) => {
  await page.goto("/posts/reddit.com/home");
  await page.getByRole("button", { name: "Home", exact: true }).click();
  const jump = page.getByPlaceholder("Subreddit...");
  await jump.pressSequentially("Ask");
  await expect(jump).toHaveValue("AskScience");
  await expect
    .poll(() =>
      jump.evaluate((input: HTMLInputElement) => [
        input.selectionStart,
        input.selectionEnd,
      ]),
    )
    .toEqual([3, 10]);
  await jump.press("Enter");
  await expect(page).toHaveURL(/\/c\/AskScience$/);
  await page.getByRole("button", { name: "AskScience", exact: true }).click();
  await jump.fill("r/NoSuggestions");
  await jump.press("Enter");
  await expect(page).toHaveURL(/\/c\/NoSuggestions$/);
});

test("searches for users and opens a result", async ({ page, reddit }) => {
  reddit.routes.set("/users/search", (url) => ({
    kind: "Listing",
    data: {
      children: [
        {
          kind: "t2",
          data: {
            id: "m1",
            name: url.searchParams.get("q") + "_watcher",
            created_utc: 1700000000,
          },
        },
        {
          kind: "t2",
          data: { id: "m2", name: "inactive", is_suspended: true },
        },
      ],
      after: null,
    },
  }));
  await page.goto("/search");
  await page.getByPlaceholder("Search posts, subreddits, users").fill("moon");
  await page.getByText("Users with “moon”").click();
  await expect(page.getByText("u/inactive")).toHaveCount(0);
  await page.getByText("u/moon_watcher").click();
  await expect(page).toHaveURL(/\/u\/moon_watcher$/);
});

test("opens pasted Reddit posts from Search", async ({ page }) => {
  await page.goto("/search");
  const input = page.getByPlaceholder("Search posts, subreddits, users");
  await input.fill("https://redd.it/abc123?utm_source=share");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/comments\/623698779$/);
  await expect(page.getByText("Take binoculars too.")).toBeVisible();
});
