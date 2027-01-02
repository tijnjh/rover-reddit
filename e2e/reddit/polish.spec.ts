import { expect, listing, reply, test } from "./fixtures";

const POST = "/posts/reddit.com/c/Astronomy/comments/623698779";

test("says so when a post doesn't exist", async ({ page, reddit }) => {
  reddit.posts = [];
  await page.goto(POST);
  await expect(page.getByText("Post not found")).toBeVisible({
    timeout: 15_000,
  });
});

test("mentions people in a way that Reddit notifies them", async ({
  page,
  reddit,
}) => {
  reddit.routes.set("/users/search", () =>
    listing([
      { kind: "t2", data: { id: "b0b", name: "some-user", created_utc: 1 } },
    ]),
  );
  await page.goto(POST);
  await page.getByRole("button", { name: "More options" }).last().click();
  await page.getByRole("button", { name: "Reply" }).click();

  const editor = page.locator(
    "ion-modal [contenteditable], ion-modal textarea",
  );
  await editor.first().click();
  await page.keyboard.type("Thanks @some");
  await page
    .locator("ion-modal")
    .getByText("some-user", { exact: true })
    .click();
  await expect(editor.first()).toContainText("Thanks u/some-user");
});

test("doesn't scroll back to a match when comments load", async ({
  page,
  reddit,
}) => {
  const long = (page: number) =>
    Array.from({ length: 40 }, (_, i) =>
      reply(`p${page}x${i}`, `Comment ${page}-${i}. ${"Stars. ".repeat(60)}`),
    );
  reddit.comments = [
    reply("c1", "Bring binoculars."),
    ...long(1),
    {
      kind: "more",
      data: {
        count: 40,
        name: "t1_m",
        id: "m",
        parent_id: "t3_abc123",
        depth: 0,
        children: ["p2x0"],
      },
    } as (typeof reddit.comments)[number],
  ];
  reddit.routes.set("/api/morechildren", () => ({
    json: { data: { things: long(2) } },
  }));

  await page.goto(POST);
  await page.getByRole("button", { name: "Find in Comments" }).click();
  await page
    .getByRole("searchbox", { name: "Find in Comments" })
    .fill("binoculars");
  await expect(page.locator("[data-find-match]")).toBeVisible();

  const list = page.locator(".virtual-scroller").last();
  await list.hover();
  await expect(async () => {
    await page.mouse.wheel(0, 3000);
    await expect(page.getByText("Comment 2-0.")).toBeVisible({ timeout: 300 });
  }).toPass({ timeout: 20_000 });

  await page.waitForTimeout(1_000);
  await expect(page.getByText("Bring binoculars.")).not.toBeInViewport();
  expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(1_000);
});

test("only shows the counts that Reddit gives in the sidebar", async ({
  page,
}) => {
  await page.goto("/posts/reddit.com/c/Astronomy/sidebar");
  await expect(page.getByText(/subscribers$/)).toBeVisible();
  await expect(page.getByText("0 comments")).toHaveCount(0);
});
