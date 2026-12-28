import { noop } from "es-toolkit";
import { createContext } from "react";
import { CommentView } from "threadiverse";

import type { VgerCommentSortType } from "../CommentSort";

interface ICommentsContext {
  refresh: () => void;
  sort?: VgerCommentSortType | null;
  prependComments: (comments: CommentView[]) => void;
  appendComments: (comments: CommentView[], expanded?: CommentView) => void;
  getComments: () => CommentView[] | void;
}

export const CommentsContext = createContext<ICommentsContext>({
  refresh: noop,
  appendComments: noop,
  prependComments: noop,
  getComments: noop,
});
