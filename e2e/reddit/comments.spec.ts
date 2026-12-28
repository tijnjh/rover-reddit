import { expect, listing, reply, test } from "./fixtures";

const post = "/posts/reddit.com/c/Astronomy/comments/623698779";

test("loads a nested branch under the right parent and retires its placeholder", async ({
  page,
  reddit,
}) => {
  reddit.comments = [
    reply("c1", "First thread", {
      replies: listing([
        {
          kind: "more",
          data: {
            id: "c2",
            name: "t1_c2",
            parent_id: "t1_c1",
            count: 3,
            children: ["c2", "c3", "c4"],
          },
        },
      ]),
    }),
    reply("c5", "Second thread"),
  ];
  reddit.routes.set("/api/morechildren", () => ({
    json: {
      data: {
        things: [
          reply("c3", "Grandchild", { parent_id: "t1_c2" }),
          reply("c2", "Second level", { parent_id: "t1_c1" }),
        ],
      },
    },
  }));
  await page.goto(post);
  await page.getByText("3 more replies").click();
  await expect(page.getByText("Second level")).toBeVisible();
  await expect(page.getByText("Grandchild")).toBeVisible();
  await expect(page.getByText(/more repl/)).toHaveCount(0);
  const requests = reddit.requests
    .map((request) => new URL(request.url()))
    .filter((url) => url.pathname.endsWith("/api/morechildren"));
  expect(requests).toHaveLength(1);
  expect(requests[0]!.searchParams.get("children")).toEqual("c2,c3,c4");
  expect(requests[0]!.searchParams.get("link_id")).toEqual("t3_abc123");
  await page.getByText("Second level").click();
  await expect(page.getByText("Grandchild")).toBeHidden();
  await expect(page.getByText("Second thread")).toBeVisible();
});

test("opens pasted comment permalinks and honors parent context", async ({
  page,
  reddit,
}) => {
  const child = reply("c3", "Linked comment", { parent_id: "t1_c2" });
  reddit.comments = [
    reply("c1", "Grandparent", {
      replies: listing([
        reply("c2", "Parent", {
          parent_id: "t1_c1",
          replies: listing([child]),
        }),
      ]),
    }),
  ];
  reddit.routes.set("/api/info", (url) =>
    url.searchParams.get("id") === "t1_c3"
      ? listing([child])
      : listing(reddit.posts),
  );
  await page.goto("/search");
  const input = page.getByPlaceholder("Search posts, subreddits, users");
  await input.fill(
    "https://old.reddit.com/r/Astronomy/comments/abc123/observing/c3/?context=1",
  );
  await input.press("Enter");
  await expect(
    page.getByText("Linked comment").filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByText("Parent", { exact: true })).toBeVisible();
  await expect(page.getByText("Grandparent")).toBeHidden();
  const request = reddit.requests.find((request) =>
    request.url().includes("/comments/abc123?"),
  );
  expect(new URL(request!.url()).searchParams.get("comment")).toBe("c3");
  await page.getByText("Load parent comments...").click();
  await expect(page.getByText("Grandparent")).toBeVisible();
});

test("finds post text, matching authors and collapsed replies in place", async ({
  page,
  reddit,
}) => {
  reddit.posts[0]!.data.selftext = "Which binoculars are best?";
  await page.goto(post);
  await page.getByText("Find a dark spot away from city lights.").click();
  await expect(page.getByText("Take binoculars too.")).toBeHidden();
  await page.getByRole("button", { name: "Find in Comments" }).click();
  const field = page.getByRole("searchbox", { name: "Find in Comments" });
  await field.fill("binoculars");
  await expect(
    page.getByRole("status").filter({ hasText: "1 of 2" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next result" }).click();
  await expect(page.locator("[data-find-match]")).toContainText(
    "Take binoculars too.",
  );
  await expect(page.getByText("Take binoculars too.")).toBeVisible();
  await field.fill("u/orion");
  await expect(page.locator("[data-find-match]")).toContainText(
    "Find a dark spot",
  );
  await field.fill("no-result");
  await expect(page.getByText("No results")).toBeVisible();
  await field.press("Escape");
  await expect(field).toBeHidden();
  await expect(page.locator("[data-find-match]")).toHaveCount(0);
  await page.getByRole("button", { name: "More options" }).first().click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Find in Comments" })
    .click();
  await expect(field).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
});

test("keeps discussions available after the author deletes their account", async ({
  page,
  reddit,
}) => {
  reddit.posts[0]!.data.author = "[deleted]";
  await page.goto(post);
  await expect(page.getByText("Take binoculars too.")).toBeVisible();
});

test("Live adds comments and stops refreshing when another sort is selected", async ({
  page,
  reddit,
}) => {
  await page.clock.install();
  reddit.posts[0]!.data.suggested_sort = "live";
  await page.goto(post);
  await expect(page.getByText("Take binoculars too.")).toBeVisible();
  reddit.comments.unshift(reply("c8", "The stars are coming out!"));
  await page.clock.fastForward(11000);
  await expect(page.getByText("The stars are coming out!")).toBeVisible();
  await expect(page.getByText("Take binoculars too.")).toBeVisible();
  await page.getByRole("button", { name: "Change sort" }).click();
  await page.getByRole("button", { name: "New", exact: true }).click();
  await expect
    .poll(() => reddit.requests.some((r) => r.url().includes("sort=new")))
    .toBe(true);
  await page.clock.fastForward(21000);
  expect(
    reddit.requests.filter((r) => r.url().includes("sort=live")),
  ).toHaveLength(2);
});
