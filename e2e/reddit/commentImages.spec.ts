import { type Page } from "@playwright/test";

import {
  expect,
  listing,
  type RedditMock,
  reply,
  subreddit,
  test,
} from "./fixtures";

const post = "/posts/reddit.com/c/Astronomy/comments/623698779";
const image = "public/logo.png";

function allow(reddit: RedditMock, media: string[]) {
  const { kind, data } = subreddit("Astronomy");
  reddit.routes.set("/r/Astronomy/about", () => ({
    kind,
    data: { ...data, allowed_media_in_comments: media },
  }));
}

/** Uploads get the ids k1, k2, … */
function acceptUploads(reddit: RedditMock) {
  let uploads = 0;
  reddit.routes.set("/api/media/asset.json", () => ({
    action: "//reddit-uploaded-media.s3-accelerate.amazonaws.com",
    fields: [{ name: "key", value: `k${++uploads}` }],
  }));
  reddit.routes.set("/api/convert_rte_body_format", (_url, request) => {
    const markdown = new URLSearchParams(request.postData()!).get(
      "markdown_text",
    )!;
    return {
      output: {
        document: markdown.split("\n\n").map((block) => {
          const id = /^!\[img\]\((\w+)\)$/.exec(block)?.[1];
          return id
            ? { e: "img", id }
            : { e: "par", c: [{ e: "text", t: block }] };
        }),
      },
    };
  });
}

const editor = (page: Page) => page.locator("ion-modal").getByRole("textbox");

async function openReply(page: Page) {
  await page.goto(post);
  await expect(page.getByText("Find a dark spot")).toBeVisible();
  await page.getByRole("button", { name: "Reply" }).click();
  await expect(editor(page)).toBeFocused();
  // The editor focuses once more after 100ms, which moves the caret
  await page.waitForTimeout(250);
}

async function pickImages(page: Page, ...files: string[]) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add image" }).click();
  await (await chooser).setFiles(files.length ? files : image);
}

const attached = (page: Page) =>
  page.locator("ion-modal").getByAltText("Attached image");
const uploading = (page: Page) => page.getByRole("progressbar");
const postButton = (page: Page) =>
  page.getByRole("button", { name: "Post", exact: true });

/** Holds uploads until released */
async function holdUploads(page: Page) {
  const held = Promise.withResolvers<number>();
  await page.route("**/_reddit/upload/", async (route) => {
    await route.fulfill({ status: await held.promise, body: "" });
  });
  return (status = 201) => held.resolve(status);
}

function acceptComments(reddit: RedditMock) {
  const sent: URLSearchParams[] = [];
  reddit.routes.set("/api/comment", (_url, request) => {
    sent.push(new URLSearchParams(request.postData()!));
    const comment = reply("new1", "My view\n\n*Processing img k1...*", {
      author: "luna",
    });
    return comment.data;
  });
  return sent;
}

const richText = (sent: URLSearchParams) =>
  JSON.parse(sent.get("richtext_json")!).document;

test("posts a comment with an image and shows it right away", async ({
  page,
  reddit,
}) => {
  allow(reddit, ["giphy", "static"]);
  acceptUploads(reddit);
  const sent = acceptComments(reddit);

  await openReply(page);
  await editor(page).pressSequentially("My view");
  await pickImages(page);
  await expect(attached(page)).toBeVisible();
  await expect(uploading(page)).toHaveCount(0);
  await expect(editor(page)).toHaveText("My view");

  await postButton(page).click();
  await expect(page.getByText("Comment posted!")).toBeVisible();
  await expect(editor(page)).toBeHidden();
  await expect(page.getByText("My view")).toBeVisible();
  await expect(page.locator('img[src^="blob:"]')).toBeVisible();

  expect(sent[0]!.has("text")).toBe(false);
  expect(richText(sent[0]!)).toEqual([
    { e: "par", c: [{ e: "text", t: "My view" }] },
    { e: "img", id: "k1" },
  ]);
});

test("keeps writing while an image uploads, and posts once it's there", async ({
  page,
  reddit,
}) => {
  allow(reddit, ["static"]);
  acceptUploads(reddit);
  const sent = acceptComments(reddit);
  const release = await holdUploads(page);

  await openReply(page);
  await editor(page).pressSequentially("My ");
  await pickImages(page);
  await expect(uploading(page)).toBeVisible();
  await page.keyboard.type("view");
  await expect(editor(page)).toHaveText("My view");

  await postButton(page).click();
  await expect(postButton(page)).toBeHidden();
  expect(sent).toHaveLength(0);
  release();
  await expect(page.getByText("Comment posted!")).toBeVisible();
  expect(richText(sent[0]!)).toHaveLength(2);
});

test("posts just images, without the removed ones", async ({
  page,
  reddit,
}) => {
  allow(reddit, ["static"]);
  acceptUploads(reddit);
  const sent = acceptComments(reddit);
  await openReply(page);
  await expect(postButton(page)).toBeDisabled();

  await pickImages(page, image, "public/favicon-96x96.png");
  await expect(attached(page)).toHaveCount(2);
  await expect(uploading(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Remove image" }).first().click();
  await expect(attached(page)).toHaveCount(1);

  await postButton(page).click();
  await expect(page.getByText("Comment posted!")).toBeVisible();
  expect(richText(sent[0]!)).toHaveLength(1);
});

test("retries a failed upload", async ({ page, reddit }) => {
  allow(reddit, ["static"]);
  acceptUploads(reddit);
  const release = await holdUploads(page);
  release(500);
  await openReply(page);
  await pickImages(page);
  await expect(page.getByText("Reddit rejected the image.")).toBeVisible();

  await page.unroute("**/_reddit/upload/");
  await page.route("**/_reddit/upload/", (route) =>
    route.fulfill({ status: 201, body: "" }),
  );
  await page.getByRole("button", { name: "Retry upload" }).click();
  await expect(page.getByRole("button", { name: "Retry upload" })).toHaveCount(
    0,
  );
  await expect(uploading(page)).toHaveCount(0);
  await expect(attached(page)).toBeVisible();
});

test("previews an image that's still uploading", async ({ page, reddit }) => {
  allow(reddit, ["static"]);
  acceptUploads(reddit);
  await holdUploads(page);
  await openReply(page);
  await pickImages(page);
  await page.getByRole("button", { name: "More formatting options" }).click();
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(
    page.locator('ion-modal .ion-padding img[src^="blob:"]'),
  ).toBeVisible();
});

test("asks before discarding a comment with only an image", async ({
  page,
  reddit,
}) => {
  allow(reddit, ["static"]);
  acceptUploads(reddit);
  await openReply(page);
  await pickImages(page);
  await expect(attached(page)).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Discard" })).toBeVisible();
});

test("edits a comment without touching its image", async ({ page, reddit }) => {
  const url = "https://preview.redd.it/k9.png?width=2&s=3";
  await page.route("https://preview.redd.it/**", (route) =>
    route.fulfill({ path: image }),
  );
  allow(reddit, ["static"]);
  acceptUploads(reddit);
  const own = reply("c1", `My view\n\n${url}`, {
    author: "luna",
    author_fullname: "t2_mo0n",
    media_metadata: { k9: { s: { u: url } } },
  });
  reddit.comments = [own];
  reddit.routes.set("/api/info", (requested) =>
    listing<unknown>(
      requested.searchParams.get("id") === "t1_c1" ? [own] : reddit.posts,
    ),
  );
  let sent: URLSearchParams | undefined;
  reddit.routes.set("/api/editusertext", (_url, request) => {
    sent = new URLSearchParams(request.postData()!);
    return own.data;
  });

  await page.goto(post);
  await expect(page.getByText("My view")).toBeVisible();
  await page.getByRole("button", { name: "Open comment options" }).click();
  await page.getByRole("button", { name: "Edit" }).click();
  await expect(attached(page)).toBeVisible();
  await expect(editor(page)).toHaveText("My view");
  await page.waitForTimeout(250);
  await page.keyboard.type("!");
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await expect
    .poll(() => sent && richText(sent))
    .toEqual([
      { e: "par", c: [{ e: "text", t: "My view!" }] },
      { e: "img", id: "k9" },
    ]);
});

test("returns to where the caret was after picking an image", async ({
  page,
  reddit,
}) => {
  allow(reddit, ["static"]);
  acceptUploads(reddit);
  await openReply(page);
  await editor(page).pressSequentially("one three");
  for (let i = 0; i < "three".length; i++)
    await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(100); // the browser reports moving the caret later
  // The photo picker on phones takes the focus, unlike in this test
  await page
    .getByRole("button", { name: "Add image" })
    .dispatchEvent("pointerdown");
  await editor(page).evaluate((element: HTMLElement) => element.blur());
  await page.locator('ion-modal input[type="file"]').setInputFiles(image);
  await expect(attached(page)).toBeVisible();
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("two ");
  await expect(editor(page)).toHaveText("one two three");
});

test("says when a subreddit doesn't allow images in comments", async ({
  page,
  reddit,
}) => {
  allow(reddit, ["video"]);
  await openReply(page);
  await expect(
    page.getByRole("button", { name: "Add image" }).locator("ion-icon"),
  ).toHaveAttribute("color", "medium");
  await page.getByRole("button", { name: "Add image" }).click();
  await expect(
    page.getByText("r/Astronomy doesn't allow images in comments."),
  ).toBeVisible();
});

test("says why Reddit refused a comment and keeps the text", async ({
  page,
  reddit,
}) => {
  allow(reddit, ["static"]);
  acceptUploads(reddit);
  reddit.routes.set("/api/comment", () => ({
    json: { errors: [["TOO_OLD", "that's archived", "parent"]] },
  }));
  await openReply(page);
  await pickImages(page);
  await expect(uploading(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("that's archived")).toBeVisible();
  await expect(attached(page)).toBeVisible();
});

test("refuses a pasted GIF where only other images are allowed", async ({
  page,
  reddit,
}) => {
  allow(reddit, ["static"]);
  await openReply(page);
  await editor(page).evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File(["x"], "a.gif", { type: "image/gif" }));
    const event = new ClipboardEvent("paste", {
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(event, "clipboardData", { value: clipboardData });
    element.dispatchEvent(event);
  });
  await expect(
    page.getByText("r/Astronomy doesn't allow GIFs in comments."),
  ).toBeVisible();
  await expect(editor(page)).toHaveText("");
});
