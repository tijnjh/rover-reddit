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

test("opens pasted Reddit posts from Search", async ({ page }) => {
  await page.goto("/search");
  const input = page.getByPlaceholder("Search posts, subreddits, users");
  await input.fill("https://redd.it/abc123?utm_source=share");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/comments\/623698779$/);
  await expect(page.getByText("Take binoculars too.")).toBeVisible();
});
