import { expect, link, listing, reply, test } from "./fixtures";

const all = "/posts/reddit.com/all";

test("filters a subreddit from r/all but not from its own page", async ({
  page,
  reddit,
}) => {
  reddit.posts.push(
    link({
      id: "cat1",
      title: "A cat",
      subreddit: "Cats",
      subreddit_id: "t5_cats",
    }),
  );
  await page.goto("/settings/blocks");
  await page.getByText("Add Subreddit").click();
  reddit.routes.set("/subreddits/search", () =>
    listing([
      {
        kind: "t5",
        data: {
          id: "cats",
          name: "t5_cats",
          display_name: "Cats",
          title: "Cats",
          created_utc: 1,
          subscribers: 1,
        },
      },
    ]),
  );
  reddit.routes.set("/r/Cats/about", () => ({
    kind: "t5",
    data: {
      id: "cats",
      name: "t5_cats",
      display_name: "Cats",
      title: "Cats",
      created_utc: 1,
      subscribers: 1,
    },
  }));
  await page.locator("ion-modal").getByRole("searchbox").fill("cats");
  await page.locator("ion-modal").getByText("Cats", { exact: true }).click();
  await expect(
    page.locator("ion-item-sliding").getByText("Cats", { exact: true }),
  ).toBeVisible();

  await page.goto(all);
  await expect(page.getByText("Observing the night sky")).toBeVisible();
  await expect(page.getByText("A cat", { exact: true })).toHaveCount(0);
  await page.goto("/posts/reddit.com/c/Cats");
  await expect(page.getByText("A cat", { exact: true })).toBeVisible();
});

test("hides NSFW posts, and keeps the choice after a reload", async ({
  page,
  reddit,
}) => {
  reddit.posts.push(link({ id: "adult", title: "After dark", over_18: true }));
  await page.goto("/settings/blocks");
  await page.getByText("Hide all NSFW").click();
  await expect(
    page.getByRole("switch", { name: "Hide all NSFW" }),
  ).toBeChecked();
  await page.goto(all);
  await expect(page.getByText("Observing the night sky")).toBeVisible();
  await expect(page.getByText("After dark")).toHaveCount(0);
});

test("still hides someone when Reddit won't let the app block them", async ({
  page,
  reddit,
}) => {
  await page.route("**/_reddit/api/api/block_user?*", (route) =>
    route.fulfill({ status: 403, json: { message: "Forbidden" } }),
  );
  reddit.comments.push(
    reply("c9", "Cloudy tonight", { author_fullname: "t2_mo0n" }),
  );
  reddit.posts.push(
    link({ id: "own", title: "By orion", author_fullname: "t2_mo0n" }),
  );
  await page.goto("/settings/blocks");
  await page.getByText("Add User").click();
  await page.getByPlaceholder("Username").fill("orion");
  await page.getByRole("button", { name: "Block", exact: true }).click();
  await expect(
    page.locator("ion-item-sliding").getByText("orion", { exact: true }),
  ).toBeVisible();

  await page.goto(all);
  await expect(page.getByText("Observing the night sky")).toBeVisible();
  await expect(page.getByText("By orion")).toHaveCount(0);

  await page.goto("/posts/reddit.com/c/Astronomy/comments/623698779");
  await expect(page.getByText("Find a dark spot")).toBeVisible();
  await expect(page.getByText("Cloudy tonight")).toBeHidden();
});

test("lists and unblocks people who are blocked on Reddit", async ({
  page,
  reddit,
}) => {
  let blocked = [{ id: "t2_troll", name: "troll", date: 1 }];
  reddit.routes.set("/prefs/blocked", () => ({
    kind: "UserList",
    data: { children: blocked },
  }));
  reddit.routes.set("/api/unfriend", (_url, request) => {
    expect(request.postData()).toBe("name=troll&container=t2_mo0n&type=enemy");
    blocked = [];
    return {};
  });
  await page.goto("/settings/blocks");
  await expect(page.getByText("troll", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  await page
    .locator("ion-item-sliding", { hasText: "troll" })
    .getByRole("button", { name: "Remove" })
    .click();
  await page
    .locator("ion-item-sliding", { hasText: "troll" })
    .getByText("Unblock")
    .click();
  await expect(page.getByText("troll", { exact: true })).toHaveCount(0);
});

test("hides posts on Reddit and lists them from there", async ({
  page,
  reddit,
}) => {
  await page.goto(all);
  const title = page.getByText("Observing the night sky", { exact: true });
  await expect(title).toBeVisible();
  const hide = page.waitForRequest((r) => r.url().includes("/api/hide?"));
  await page.getByRole("button", { name: "More" }).first().click();
  await page.getByRole("button", { name: "Hide", exact: true }).click();
  expect((await hide).postData()).toBe("id=t3_abc123");
  await expect(title).toHaveCount(0);

  reddit.posts[0]!.data.hidden = true;
  await page.goto("/profile/reddit.com/u/luna/hidden");
  await expect(title).toBeVisible();
  const unhide = page.waitForRequest((r) => r.url().includes("/api/unhide?"));
  reddit.routes.set("/api/unhide", () => {
    reddit.posts = [];
    return {};
  });
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "Reset hidden posts" }).click();
  await unhide;
});
