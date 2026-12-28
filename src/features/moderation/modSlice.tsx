import { createSelector, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { isBefore, subSeconds } from "date-fns";
import { groupBy } from "es-toolkit";
import { CommentReport, PostReport } from "threadiverse";

import { clientSelector, jwtSelector } from "#/features/auth/authSelectors";
import { AppDispatch, RootState } from "#/store";

import { REPORT_SYNC_INTERVAL_IN_SECONDS } from "./BackgroundReportSync";

interface PostState {
  commentReports: CommentReport[];
  postReports: PostReport[];
  reportSyncState: "init" | "syncing" | "synced";
  reportSyncTimestamp: number;
}

const initialState: PostState = {
  commentReports: [],
  postReports: [],
  reportSyncState: "init",
  reportSyncTimestamp: 0,
};

export const modSlice = createSlice({
  name: "mod",
  initialState,
  reducers: {
    sync: (state) => {
      state.reportSyncState = "syncing";
    },
    syncComplete: (state) => {
      state.reportSyncState = "synced";
      state.reportSyncTimestamp = Date.now();
    },
    syncFail: (state) => {
      if (state.reportSyncState === "syncing") state.reportSyncState = "init";
    },
    receivedCommentReports: (state, action: PayloadAction<CommentReport[]>) => {
      state.commentReports = action.payload;
    },
    receivedPostReports: (state, action: PayloadAction<PostReport[]>) => {
      state.postReports = action.payload;
    },
    resolvedCommentReport: (state, action: PayloadAction<number>) => {
      state.commentReports = state.commentReports.filter(
        (r) => r.comment_id !== action.payload,
      );
    },
    resolvedPostReport: (state, action: PayloadAction<number>) => {
      state.postReports = state.postReports.filter(
        (r) => r.post_id !== action.payload,
      );
    },
    resetMod: () => initialState,
  },
});

export default modSlice.reducer;

const {
  sync,
  syncComplete,
  syncFail,
  receivedPostReports,
  receivedCommentReports,
  resolvedCommentReport,
  resolvedPostReport,
} = modSlice.actions;
export const { resetMod } = modSlice.actions;

export const reportsByCommentIdSelector = createSelector(
  [(state: RootState) => state.mod.commentReports],
  (reports) => {
    return groupBy(reports, (r) => r.comment_id);
  },
);

export const reportsByPostIdSelector = createSelector(
  [(state: RootState) => state.mod.postReports],
  (reports) => {
    return groupBy(reports, (r) => r.post_id);
  },
);

export const syncReports =
  (force = false) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    // If not forced refresh, only refresh every 10 minutes
    const syncThreshold = subSeconds(
      new Date(),
      REPORT_SYNC_INTERVAL_IN_SECONDS,
    );

    if (!force && !isBefore(getState().mod.reportSyncTimestamp, syncThreshold))
      return;

    const jwt = jwtSelector(getState());

    if (!jwt) return;

    const syncState = getState().mod.reportSyncState;

    switch (syncState) {
      case "syncing":
        break;
      case "init":
      case "synced": {
        dispatch(sync());

        try {
          const { posts, comments } =
            await clientSelector(getState()).getReports();

          dispatch(receivedPostReports(posts));
          dispatch(receivedCommentReports(comments));
        } catch (error) {
          dispatch(syncFail());
          throw error;
        }

        dispatch(syncComplete());
      }
    }
  };

/** Approving or removing something settles its reports on Reddit */
export const resolveCommentReport =
  (commentId: number) => async (dispatch: AppDispatch) => {
    dispatch(resolvedCommentReport(commentId));
  };

/** Approving or removing something settles its reports on Reddit */
export const resolvePostReport =
  (postId: number) => async (dispatch: AppDispatch) => {
    dispatch(resolvedPostReport(postId));
  };
