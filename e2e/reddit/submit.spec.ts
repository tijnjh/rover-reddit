import { expect, link, listing, reply, test } from "./fixtures";

const community = "/posts/reddit.com/c/Astronomy";

test("submits a text post with flair and options", async ({ page, reddit }) => {
  reddit.routes.set("/r/Astronomy/api/link_flair_v2", () => [
    { id: "f1", text: "Question" },
    { id: "f2", text: "Discussion" },
  ]);
  let form: URLSearchParams | undefined;
  reddit.routes.set("/api/submit", (_url, request) => {
    form = new URLSearchParams(request.postData()!);
    reddit.posts.push(link({ id: "new1", title: form.get("title")! }));
    return { json: { errors: [], data: { id: "new1" } } };
  });

  await page.goto(community);
  await expect(page.getByText("Observing the night sky")).toBeVisible();
  await page.getByRole("button", { name: "More options" }).last().click();
  await page.getByRole("button", { name: "Submit Post" }).click();
  await page.locator("ion-segment-button", { hasText: "Text" }).click();
  await page.getByPlaceholder("Title").fill("Which telescope?");
  await page.getByText("Flair", { exact: true }).click();
  await page.getByRole("button", { name: "Question" }).click();
  await page.getByText("Spoiler", { exact: true }).click();
  await page.getByText("Inbox Replies").click();
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect
    .poll(() => form && Object.fromEntries(form))
    .toMatchObject({
      sr: "Astronomy",
      kind: "self",
      title: "Which telescope?",
      flair_id: "f1",
      flair_text: "Question",
      spoiler: "true",
      nsfw: "false",
      sendreplies: "false",
    });
});

test("uploads a photo and finds the resulting post", async ({
  page,
  reddit,
}) => {
  reddit.routes.set("/api/media/asset.json", () => ({
    args: {
      action: "//reddit-uploaded-media.s3-accelerate.amazonaws.com",
      fields: [{ name: "key", value: "rte_images/k1" }],
    },
  }));
  let submitted = "";
  reddit.routes.set("/api/submit", (_url, request) => {
    submitted = request.postData()!;
    return { json: { errors: [], data: { user_submitted_page: "x" } } };
  });
  reddit.routes.set("/user/luna/submitted", () =>
    listing([
      link({ id: "pic1", title: "The moon", created_utc: Date.now() / 1000 }),
    ]),
  );
  await page.goto(community);
  await expect(page.getByText("Observing the night sky")).toBeVisible();
  await page.getByRole("button", { name: "More options" }).last().click();
  await page.getByRole("button", { name: "Submit Post" }).click();
  await page.getByPlaceholder("Title").fill("The moon");
  await page.locator("#media-upload-post").setInputFiles({
    name: "moon.png",
    mimeType: "image/png",
    buffer: Buffer.from("png"),
  });
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Posted! Tap to view.")).toBeVisible();
  expect(Object.fromEntries(new URLSearchParams(submitted))).toMatchObject({
    kind: "image",
    url: "https://reddit-uploaded-media.s3-accelerate.amazonaws.com/rte_images/k1",
  });
});

test("offers the subreddit's rules when reporting", async ({
  page,
  reddit,
}) => {
  reddit.routes.set("/r/Astronomy/about/rules", () => ({
    rules: [{ short_name: "1", violation_reason: "Off topic" }],
  }));
  await page.goto(community);
  await expect(page.getByText("Observing the night sky")).toBeVisible();
  await page.getByRole("button", { name: "More options" }).first().click();
  await page.getByRole("button", { name: "Report" }).click();
  const report = page.waitForRequest((r) => r.url().includes("/api/report?"));
  await page.getByRole("button", { name: "Off topic" }).click();
  expect((await report).postData()).toContain("reason=Off+topic");
});

test("works through the mod queue", async ({ page, reddit }) => {
  reddit.routes.set("/subreddits/mine/moderator", () =>
    reddit.respondDefault("/subreddits/mine/subscriber"),
  );
  let queue = [
    reply("spam", "Buy my telescope", {
      user_reports: [["Spam", 2]],
      mod_reports: [],
    }),
  ];
  reddit.routes.set("/r/mod/about/modqueue", () => listing(queue));
  reddit.routes.set("/r/mod/about/reports", () => listing(queue));
  reddit.routes.set("/api/info", () => listing(queue));
  await page.goto("/posts/reddit.com/mod/modqueue");
  await expect(page.getByText("Buy my telescope")).toBeVisible();
  await expect(page.getByText(/2 reports/i)).toBeVisible();
  const remove = page.waitForRequest((r) => r.url().includes("/api/remove?"));
  await page.getByRole("button", { name: "Remove" }).click();
  expect((await remove).postData()).toBe("id=t1_spam&spam=false");
  await expect(page.getByText(/2 reports/i)).toHaveCount(0);
  expect(
    reddit.requests.filter((r) => r.url().includes("/api/approve")),
  ).toHaveLength(0);
  queue = [];
});
