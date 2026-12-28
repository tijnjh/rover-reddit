import { expect, link, reply, test } from "./fixtures";

const cover = "https://preview.redd.it/first.jpg";

test.beforeEach(async ({ page }) => {
  await page.route(
    /https:\/\/(preview\.redd\.it|emoji\.redditmedia\.com)\//,
    (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="100%" height="100%" fill="${route.request().url() === cover ? "#193053" : "#b56738"}"/></svg>`,
      }),
  );
});

test("shows rich flair and conceals spoilers in the feed, then opens the full post", async ({
  page,
  reddit,
}) => {
  reddit.posts = [
    link({
      link_flair_text: "Ask a pro",
      link_flair_background_color: "#2b5484",
      link_flair_text_color: "light",
      link_flair_richtext: [
        {
          e: "emoji",
          a: ":moon:",
          u: "https://emoji.redditmedia.com/moon.png",
        },
        { e: "text", t: " Ask a pro" },
      ],
      author_flair_text: "Photographer",
      spoiler: true,
      selftext: "The sky is green.",
    }),
  ];
  reddit.comments = [
    reply("c1", "Moonrise at midnight.", {
      author_flair_text: "Observer",
      score_hidden: true,
      score: 582,
    }),
  ];
  await page.goto("/posts/reddit.com/home");
  await expect(page.getByText("Ask a pro")).toBeVisible();
  await expect(page.getByAltText(":moon:")).toBeVisible();
  await expect(page.getByText("Spoiler", { exact: true })).toBeVisible();
  await expect(page.getByText("The sky is green.")).toHaveCount(0);
  await page.getByText("Observing the night sky").click();
  await expect(page.getByText("The sky is green.")).toBeVisible();
  await expect(page.getByText("Photographer", { exact: true })).toBeVisible();
  await expect(page.getByText("Observer", { exact: true })).toBeVisible();
  await expect(page.getByText("582", { exact: true })).toHaveCount(0);
});

test("a spoiler image is blurred in the feed and available on tap", async ({
  page,
  reddit,
}) => {
  reddit.posts = [
    link({
      is_self: false,
      url: cover,
      selftext: "",
      post_hint: "image",
      spoiler: true,
    }),
  ];
  await page.goto("/posts/reddit.com/home");
  const thumb = page.locator(`img[src="${cover}"]`).first();
  await expect(thumb).toBeVisible();
  await expect(page.locator(".blur-overlay-container")).toContainText(
    "Spoiler",
  );
  await thumb.click();
  await expect(page.locator(".pswp .pswp__img").first()).toBeVisible();
});
