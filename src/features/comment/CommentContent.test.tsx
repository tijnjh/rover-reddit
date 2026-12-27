import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { Comment } from "threadiverse";
import { expect, it, vi } from "vitest";

import store from "#/store";

import CommentContent from "./CommentContent";

// The real one needs ResizeObserver and Ionic, which don't work in jsdom
vi.mock("#/features/shared/markdown/MarkdownImg", () => ({
  default: ({ src }: { src?: string }) => <img alt="" src={src} />,
}));

it("shows a bare reddit image link as an image, without link or link card", () => {
  const url = "https://preview.redd.it/abc.jpeg?width=216&format=pjpg&s=123";

  const { container } = render(
    <Provider store={store}>
      <CommentContent
        item={
          {
            id: 1,
            ap_id: "https://reddit.com/r/a/comments/1/_/2/",
            content: `I'm glad\n\n${url}`,
          } as Comment
        }
      />
    </Provider>,
  );

  expect(container.querySelector("img")?.getAttribute("src")).toBe(url);
  expect(container.querySelector("a")).toBeNull();
  expect(container.textContent?.trim()).toBe("I'm glad");
});
