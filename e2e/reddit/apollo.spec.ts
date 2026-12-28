import { expect, test } from "./fixtures";

test("labels profile totals as karma", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.getByText("Comment Karma")).toBeVisible();
  await page.getByText("Post Karma").click();
  await expect(page.getByText("4,293 Total Karma")).toBeVisible();
});
