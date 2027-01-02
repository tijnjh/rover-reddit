import { expect, link, reply, test } from "./fixtures";

const cover = "https://preview.redd.it/first.jpg";
const second = "https://preview.redd.it/second.jpg";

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

test("albums skip unavailable slides, preserve order and follow the current caption and link", async ({
  page,
  reddit,
}) => {
  reddit.posts = [
    link({
      is_gallery: true,
      is_self: false,
      selftext: "",
      gallery_data: {
        items: [
          { media_id: "one", caption: "Blue sky" },
          { media_id: "bad" },
          {
            media_id: "two",
            caption: "Red sky",
            outbound_url: "https://example.com/album?item=2&amp;height=420",
          },
        ],
      },
      media_metadata: {
        two: { s: { x: 640, y: 420, u: second } },
        bad: {
          status: "failed",
          s: { u: "https://preview.redd.it/broken.jpg" },
        },
        one: { s: { x: 640, y: 420, u: cover } },
      },
    }),
  ];
  await page.goto("/posts/reddit.com/home");
  await expect(
    page.getByRole("img", { name: "Album with 2 images" }),
  ).toBeVisible();
  const thumb = page.getByAltText("Blue sky");
  await expect(thumb).toHaveAttribute("src", cover);
  await thumb.click();
  const viewer = page.locator(".pswp");
  await expect(viewer.locator(".pswp__counter")).toHaveText("1 / 2");
  await expect(viewer.getByText("Blue sky")).toBeVisible();
  await expect(viewer.locator(".pswp__img[src*='second']")).toHaveCount(1);
  await page.keyboard.press("ArrowRight");
  await expect(viewer.locator(".pswp__counter")).toHaveText("2 / 2");
  await expect(viewer.getByText("Red sky")).toBeVisible();
  await expect(
    viewer.getByRole("link", { name: /example.com/ }),
  ).toHaveAttribute("href", "https://example.com/album?item=2&height=420");
  await page.keyboard.press("ArrowLeft");
  await expect(viewer.getByText("Blue sky")).toBeVisible();
  await expect(viewer.getByRole("link", { name: /example.com/ })).toHaveCount(
    0,
  );
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(thumb).toBeVisible();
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

test("a tall image is cropped in the feed and shown whole when tapped", async ({
  page,
  reddit,
}) => {
  const tall = "https://preview.redd.it/tall.jpg";
  await page.route(tall, (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1800"><rect width="100%" height="100%" fill="#b56738"/><rect width="100%" height="300" fill="#193053"/></svg>`,
    }),
  );
  reddit.posts = [
    link({
      is_self: false,
      url: tall,
      selftext: "",
      post_hint: "image",
    }),
  ];
  await page.goto("/posts/reddit.com/home");
  const thumb = page.locator(`img[src="${tall}"]`).first();
  await expect
    .poll(async () => {
      const box = await thumb.boundingBox();
      return box && box.height / box.width;
    })
    .toBeCloseTo(1.25, 1);

  await thumb.click();
  const image = page.locator(
    ".pswp img.pswp__img:not(.pswp__img--placeholder)",
  );
  await expect
    .poll(async () => {
      const box = await image.first().boundingBox();
      return box && box.height / box.width;
    })
    .toBeCloseTo(3, 1);
  expect((await image.first().boundingBox())!.height).toBeLessThanOrEqual(
    page.viewportSize()!.height,
  );

  await page.keyboard.press("Escape");
  await expect(page.locator(".pswp")).toBeHidden();
  await expect(thumb).toBeVisible();
});

for (const over_18 of [false, true])
  test(`a redgifs video ${over_18 ? "is blurred and " : ""}plays in the feed when tapped`, async ({
    page,
    reddit,
  }) => {
    const embeds: string[] = [];
    await page.route("https://www.redgifs.com/**", (route) => {
      embeds.push(route.request().url());
      return route.fulfill({ contentType: "text/html", body: "player" });
    });
    reddit.posts = [
      link({
        is_self: false,
        over_18,
        url: "https://www.redgifs.com/watch/HappyOtter",
        selftext: "",
        post_hint: "rich:video",
        preview: {
          images: [{ source: { url: cover, width: 640, height: 420 } }],
        },
      }),
    ];
    await page.goto("/posts/reddit.com/home");
    const play = page.getByRole("button", { name: "Play redgifs video" });
    await expect(play.locator("img")).toHaveAttribute("src", cover);
    await expect(page.locator(".blur-overlay-container")).toHaveCount(
      over_18 ? 1 : 0,
    );
    expect(embeds).toEqual([]);

    await play.click();
    await expect(
      page
        .frameLocator("iframe[src='https://www.redgifs.com/ifr/happyotter']")
        .getByText("player"),
    ).toBeVisible();
    await expect(page.locator(".blur-overlay-container")).toHaveCount(0);
    await expect(page).toHaveURL(/\/home$/);
  });
