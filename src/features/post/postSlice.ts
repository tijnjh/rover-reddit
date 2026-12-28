import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { isErrorCode, NotFoundError, Post, PostView } from "threadiverse";

import {
  clientSelector,
  handleOrInstanceSelector,
  jwtSelector,
  userHandleSelector,
} from "#/features/auth/authSelectors";
import { resolvePostReport } from "#/features/moderation/modSlice";
import {
  fetchTagsForHandles,
  updateTagVotes,
} from "#/features/tags/userTagSlice";
import { getRemoteHandle } from "#/helpers/lemmy";
import { voteToIsUpvote } from "#/helpers/vote";
import { db } from "#/services/db";
import { IPostMetadata } from "#/services/db/types";
import { AppDispatch, RootState } from "#/store";

interface PostHiddenData {
  /**
   * Is post hidden?
   */
  hidden: boolean;

  /**
   * Should post be immediately hidden from feed, or just on next refresh?
   *
   * (For example: User pressing "hide" immediately hides,
   * vs "auto hide" hiding on refresh)
   */
  immediate: boolean;
}

interface PostState {
  postById: Record<string, PostView | "not-found">;

  /**
   * Separate deleted dictionary is so that the feed can observe and not get hammered with updates
   * (this should only ever change when the user deletes their own post to trigger the feed to hide it)
   */
  postDeletedById: Record<string, boolean>;

  postHiddenById: Record<string, PostHiddenData>;
  postVotesById: Record<string, 1 | -1 | 0 | undefined>;
  postSavedById: Record<string, boolean | undefined>;
  postReadById: Record<string, boolean>;
  postCollapsedById: Record<string, boolean>;
}

const initialState: PostState = {
  postById: {},
  postDeletedById: {},
  postHiddenById: {},
  postVotesById: {},
  postSavedById: {},
  postReadById: {},
  postCollapsedById: {},
};

export const postSlice = createSlice({
  name: "post",
  initialState,
  reducers: {
    updatePostVote: (
      state,
      action: PayloadAction<{ postId: number; vote: -1 | 1 | 0 | undefined }>,
    ) => {
      state.postVotesById[action.payload.postId] = action.payload.vote;
    },
    updatePostSaved: (
      state,
      action: PayloadAction<{ postId: number; saved: boolean | undefined }>,
    ) => {
      state.postSavedById[action.payload.postId] = action.payload.saved;
    },
    resetPosts: () => initialState,
    updatePostRead: (state, action: PayloadAction<{ postId: number }>) => {
      state.postReadById[action.payload.postId] = true;
    },
    markPostCommentsRead: (
      state,
      {
        payload,
      }: PayloadAction<{
        postId: number;
        readCommentsAt: string;
        count: number;
      }>,
    ) => {
      const post = state.postById[payload.postId];
      if (!post || post === "not-found") return;
      post.read_comments_at = payload.readCommentsAt;
      post.unread_comments = 0;
      post.post.comments = payload.count;
    },
    receivedPostNotFound: (state, action: PayloadAction<number>) => {
      state.postById[action.payload] = "not-found";
    },
    postDeleted: (state, action: PayloadAction<number>) => {
      state.postDeletedById[action.payload] = true;
    },
    togglePostCollapse: (state, action: PayloadAction<number>) => {
      state.postCollapsedById[action.payload] =
        !state.postCollapsedById[action.payload];
    },
    resetHidden: (state) => {
      state.postHiddenById = {};
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(receivedPosts.fulfilled, (state, action) => {
        const { posts, postHiddenById } = action.payload;

        for (const post of posts) {
          const previous = state.postById[post.post.id];
          // A read can finish after this listing's database lookup.
          if (
            typeof previous === "object" &&
            previous.read_comments_at &&
            (!post.read_comments_at ||
              previous.read_comments_at > post.read_comments_at)
          ) {
            state.postById[post.post.id] = {
              ...post,
              read_comments_at: previous.read_comments_at,
              unread_comments: Math.max(
                0,
                post.post.comments -
                  previous.post.comments +
                  previous.unread_comments,
              ),
            };
          } else {
            state.postById[post.post.id] = post;
          }

          const hidden = postHiddenById[post.post.id];
          if (hidden)
            state.postHiddenById[post.post.id] = {
              hidden,

              // Inherit immediate value, if already hidden with immediate = false
              immediate: state.postHiddenById[post.post.id]?.immediate ?? true,
            };
          if (post.read) state.postReadById[post.post.id] = post.read;

          if (post.my_vote)
            state.postVotesById[post.post.id] = post.my_vote as 1 | -1;

          if (post.saved) state.postSavedById[post.post.id] = post.saved;

          // If user restores a post, reset local state
          // (you can't do this through Voyager, but you can with lemmy-ui)
          if (!post.post.deleted && state.postDeletedById[post.post.id]) {
            delete state.postDeletedById[post.post.id];
          }
        }
      })
      .addCase(updatePostHidden.fulfilled, (state, action) => {
        if (!action.payload) return;

        state.postHiddenById[action.payload.metadata.post_id] = {
          hidden: !!action.payload.metadata.hidden,
          immediate: action.payload.immediate,
        };
      })
      .addCase(bulkUpdatePostsHidden.fulfilled, (state, action) => {
        if (!action.payload) return;

        for (const metadata of action.payload.metadata) {
          state.postHiddenById[metadata.post_id] = {
            hidden: !!metadata.hidden,
            immediate: action.payload.immediate,
          };
        }
      });
  },
});

export const updatePostHidden = createAsyncThunk(
  "post/updatePostHidden",
  async (
    {
      postId,
      hidden,
      immediate,
    }: { postId: number; hidden: boolean; immediate: boolean },
    thunkAPI,
  ) => {
    const rootState = thunkAPI.getState() as RootState;
    const handle = userHandleSelector(rootState);

    if (!handle) return;

    const newPostMetadata: IPostMetadata = {
      post_id: postId,
      user_handle: handle,
      hidden: hidden ? 1 : 0,
      hidden_updated_at: Date.now(),
    };

    await db.upsertPostMetadata(newPostMetadata);
    clientSelector(rootState).setPostsHidden([postId], hidden);

    return { metadata: newPostMetadata, immediate };
  },
);

export const bulkUpdatePostsHidden = createAsyncThunk(
  "post/bulkUpdatePostsHidden",
  async (
    {
      postIds,
      hidden,
      immediate,
    }: { postIds: number[]; hidden: boolean; immediate: boolean },
    thunkAPI,
  ) => {
    const rootState = thunkAPI.getState() as RootState;
    const handle = userHandleSelector(rootState);

    if (!handle) return;

    const newPostMetadata: IPostMetadata[] = postIds.map((postId) => ({
      post_id: postId,
      user_handle: handle,
      hidden: hidden ? 1 : 0,
      hidden_updated_at: Date.now(),
    }));

    await Promise.all(
      newPostMetadata.map((metadata) => db.upsertPostMetadata(metadata)),
    );
    clientSelector(rootState).setPostsHidden(postIds, hidden);

    return { metadata: newPostMetadata, immediate };
  },
);

export const receivedPosts = createAsyncThunk(
  "post/receivedPosts",
  async (posts: PostView[], thunkAPI) => {
    const rootState = thunkAPI.getState() as RootState;
    const handle = handleOrInstanceSelector(rootState);
    const postHiddenById: Record<string, boolean> = {};

    if (!handle)
      return {
        posts,
        postHiddenById,
      };

    const receivedPostsIds = posts.map((post) => post.post.id);

    let postMetadatas: IPostMetadata[];

    try {
      postMetadatas = await db.getPostMetadatas(receivedPostsIds, handle);
    } catch (error) {
      // If lockdown mode or indexeddb unavailable, continue
      postMetadatas = [];
      console.error("Error fetching post metadatas", error);
    }

    // Posts hidden on reddit.com, or on another device
    for (const { post, hidden } of posts)
      if (hidden) postHiddenById[post.id] = true;

    const metadata = new Map(postMetadatas.map((row) => [row.post_id, row]));
    for (const postMetadata of postMetadatas) {
      if (postMetadata.hidden !== undefined)
        postHiddenById[postMetadata.post_id] = !!postMetadata.hidden;
    }

    thunkAPI.dispatch(
      fetchTagsForHandles(posts.map((c) => getRemoteHandle(c.creator))),
    );

    return {
      posts: posts.map((view) => {
        const row = metadata.get(view.post.id);
        if (!row?.read_at && !row?.read_comments_at) return view;
        return {
          ...view,
          read: !!row.read_at,
          read_comments_at: row.read_comments_at,
          unread_comments:
            row.read_comment_count == null
              ? 0
              : Math.max(0, view.post.comments - row.read_comment_count),
        };
      }),
      postHiddenById,
    };
  },
);

// Action creators are generated for each case reducer function
export const {
  updatePostVote,
  resetPosts,
  updatePostSaved,
  updatePostRead,
  markPostCommentsRead,
  receivedPostNotFound,
  postDeleted,
  togglePostCollapse,
  resetHidden,
} = postSlice.actions;

export default postSlice.reducer;

export const savePost =
  (post: PostView, save: boolean) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const postId = post.post.id;
    const oldSaved = getState().post.postSavedById[postId];

    const { upvoteOnSave } = getState().settings.general.posts;

    if (upvoteOnSave && save) {
      dispatch(voteOnPost(post, 1));
    }

    dispatch(updatePostSaved({ postId, saved: save }));

    try {
      await clientSelector(getState())?.savePost({
        post_id: postId,
        save,
      });
    } catch (error) {
      dispatch(updatePostSaved({ postId, saved: oldSaved }));

      throw error;
    }
  };

/**
 * Reddit has no API for the last time this account read a thread. Media
 * views and scrolling mark only the post. A successful full discussion load
 * also records the comment total, including zero on a brand new post.
 */
export const setPostRead =
  (postId: number, commentCount?: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const state = getState();
    if (state.settings.general.posts.disableMarkingRead) return;
    if (commentCount == null && state.post.postReadById[postId]) return;
    const handle = handleOrInstanceSelector(state);
    if (!handle) return;

    const now = new Date().toISOString();
    dispatch(updatePostRead({ postId }));
    const metadata: IPostMetadata = {
      post_id: postId,
      user_handle: handle,
      read_at: now,
    };
    if (commentCount != null) {
      dispatch(
        markPostCommentsRead({
          postId,
          readCommentsAt: now,
          count: commentCount,
        }),
      );
      metadata.read_comments_at = now;
      metadata.read_comment_count = commentCount;
    }
    try {
      await db.upsertPostMetadata(metadata);
    } catch (error) {
      // Retain in-memory state when the browser disallows persistent storage.
      console.warn("Could not save reading history", error);
    }
  };

export const setPostHidden =
  (postId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    if (!jwtSelector(getState())) return;

    if (getState().settings.general.posts.disableMarkingRead) return;
    if (!getState().settings.general.posts.autoHideRead) return;

    dispatch(hidePost(postId, false));
  };

export const voteOnPost =
  (post: PostView, vote: 1 | -1 | 0) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const postId = post.post.id;

    const oldVote = getState().post.postVotesById[postId];

    dispatch(updatePostVote({ postId, vote }));

    dispatch(setPostRead(postId));

    dispatch(
      updateTagVotes({
        handle: getRemoteHandle(post.creator),
        oldVote,
        newVote: vote,
      }),
    );

    try {
      await clientSelector(getState())?.likePost({
        post_id: postId,
        is_upvote: voteToIsUpvote(vote),
      });
    } catch (error) {
      dispatch(updatePostVote({ postId, vote: oldVote }));

      dispatch(
        updateTagVotes({
          handle: getRemoteHandle(post.creator),
          oldVote: vote,
          newVote: oldVote,
        }),
      );

      throw error;
    }
  };

export const getPost =
  (id: number) => async (dispatch: AppDispatch, getState: () => RootState) => {
    let result;

    try {
      result = await clientSelector(getState()).getPost({
        id,
      });
    } catch (error) {
      if (error instanceof NotFoundError || isErrorCode(error, "unknown")) {
        dispatch(receivedPostNotFound(id));
      }

      throw error;
    }

    dispatch(receivedPosts([result.post_view]));
    return result;
  };

export const deletePost =
  (id: number) => async (dispatch: AppDispatch, getState: () => RootState) => {
    await clientSelector(getState()).deletePost({
      post_id: id,
      deleted: true,
    });

    dispatch(postDeleted(id));
  };

export const hidePost =
  (postId: number, immediate = true) =>
  async (dispatch: AppDispatch) => {
    await dispatch(updatePostHidden({ postId, hidden: true, immediate }));
  };

export const hidePosts =
  (postIds: number[], immediate = true) =>
  async (dispatch: AppDispatch) => {
    await dispatch(bulkUpdatePostsHidden({ postIds, hidden: true, immediate }));
  };

export const unhidePost =
  (postId: number, immediate = true) =>
  async (dispatch: AppDispatch) => {
    await dispatch(updatePostHidden({ postId, hidden: false, immediate }));
  };

export const clearHidden =
  () => async (dispatch: AppDispatch, getState: () => RootState) => {
    const handle = userHandleSelector(getState());
    if (!handle) return;
    await clientSelector(getState()).unhideAllPosts();
    await db.clearHiddenPosts(handle);
    await dispatch(resetHidden());
  };

export const postHiddenByIdSelector = (state: RootState) => {
  return state.post.postHiddenById;
};

export const modRemovePost =
  (post: Post, removed: boolean, reason?: string) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const response = await clientSelector(getState())?.removePost({
      post_id: post.id,
      removed,
      reason,
    });

    dispatch(receivedPosts([response.post_view]));
    await dispatch(resolvePostReport(post.id));
  };

export const modLockPost =
  (postId: number, locked: boolean) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const response = await clientSelector(getState())?.lockPost({
      post_id: postId,
      locked,
    });

    dispatch(receivedPosts([response.post_view]));
  };

export const modStickyPost =
  (postId: number, stickied: boolean) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const response = await clientSelector(getState())?.featurePost({
      post_id: postId,
      feature_type: "community",
      featured: stickied,
    });

    dispatch(receivedPosts([response.post_view]));
  };
