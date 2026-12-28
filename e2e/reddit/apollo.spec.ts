import { expect, link, listing, test } from "./fixtures";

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
