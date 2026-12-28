import { expect, listing, reply, test } from "./fixtures";

const feed = "/posts/reddit.com/home";
const post = "/posts/reddit.com/c/Astronomy/comments/623698779";

test("persists new counts across reloads, tints recent replies once, and leaves the title count in place", async ({
  page,
  reddit,
}) => {
  const title = page.getByText("Observing the night sky", { exact: true });
  const now = Date.now();
  await page.clock.setFixedTime(now);
  await page.goto(feed);
  await expect(title).toBeVisible();
  await expect(page.getByText("+2", { exact: true })).toHaveCount(0);
  await title.click();
  await expect(page.getByText("Take binoculars too.")).toBeVisible();
  expect(
    reddit.requests.filter((r) => r.url().includes("/api/info?")),
  ).toHaveLength(0);
  reddit.posts[0]!.data.num_comments = 3;
  reddit.comments.push(
    reply("c8", "Newly posted", { created_utc: now / 1000 + 60 }),
  );
  await page.clock.setFixedTime(now + 120000);
  await page.goto(feed);
  await expect(page.getByText("+1", { exact: true })).toBeVisible();
  await title.click();
  await expect(page.getByText("1 New", { exact: true })).toBeVisible();
  const unread = page.locator("ion-item[data-unread=true]");
  await expect(page.getByText("Newly posted")).toBeVisible();
  await expect(unread).toHaveCount(1);
  await expect(unread).toContainText("Newly posted");
  await page.goBack();
  await expect(
    page.getByRole("link", { name: "Observing the night sky", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("+1", { exact: true })).toHaveCount(0);
  await page.goto(post);
  await expect(page.getByText("Newly posted")).toBeVisible();
  await expect(unread).toHaveCount(0);
  await expect(page.getByText("1 New", { exact: true })).toHaveCount(0);
});

test("records an empty discussion and a permalink does not clear other unread comments", async ({
  page,
  reddit,
}) => {
  reddit.posts[0]!.data.num_comments = 0;
  reddit.comments = [];
  await page.goto(post);
  await expect(page.getByText("No Comments", { exact: true })).toBeVisible();
  const child = reply("c7", "First comment");
  reddit.posts[0]!.data.num_comments = 1;
  reddit.comments = [child];
  reddit.routes.set("/api/info", (url) =>
    url.searchParams.get("id") === "t1_c7"
      ? listing([child])
      : listing(reddit.posts),
  );
  await page.goto("/search");
  const input = page.getByPlaceholder("Search posts, subreddits, users");
  await input.fill(
    "https://www.reddit.com/r/Astronomy/comments/abc123/observing/c7/",
  );
  await input.press("Enter");
  await expect(
    page.getByText("First comment").filter({ visible: true }),
  ).toBeVisible();
  await page.goto(feed);
  await expect(page.getByText("+1", { exact: true })).toBeVisible();
});
