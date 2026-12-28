import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { NotFoundError, ResolveObjectResponse } from "threadiverse";

import { clientSelector } from "#/features/auth/authSelectors";
import { receivedComments } from "#/features/comment/commentSlice";
import { receivedCommunity } from "#/features/community/communitySlice";
import { receivedPosts } from "#/features/post/postSlice";
import { extractLemmyLinkFromPotentialFediRedirectService } from "#/features/share/fediRedirect";
import { receivedUsers } from "#/features/user/userSlice";
import { AppDispatch, RootState } from "#/store";

interface ResolveState {
  objectByUrl: Record<string, "couldnt_find_object" | ResolveObjectResponse>;
}

const initialState: ResolveState = {
  objectByUrl: {},
};

export const resolveSlice = createSlice({
  name: "resolve",
  initialState,
  reducers: {
    couldNotFindUrl: (state, action: PayloadAction<string>) => {
      state.objectByUrl[action.payload] = "couldnt_find_object";
    },
    resolvedObject: (
      state,
      action: PayloadAction<{
        url: string;
        object: ResolveObjectResponse;
      }>,
    ) => {
      state.objectByUrl[action.payload.url] = action.payload.object;
    },
    resetResolve: () => initialState,
  },
});

// Action creators are generated for each case reducer function
export const { couldNotFindUrl, resolvedObject, resetResolve } =
  resolveSlice.actions;

export default resolveSlice.reducer;

/** Resolve a Reddit permalink using the active account. */
export const resolveObject =
  (url: string, signal?: AbortSignal) =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<ResolveObjectResponse> => {
    let object: ResolveObjectResponse;
    try {
      object = await clientSelector(getState()).resolveObject(
        { q: unfurlRedirectServiceIfNeeded(url) },
        { signal },
      );
    } catch (error) {
      if (error instanceof NotFoundError) dispatch(couldNotFindUrl(url));
      throw error;
    }
    if (signal?.aborted) throw signal.reason;

    if (object.comment) {
      dispatch(receivedComments([object.comment]));
    } else if (object.community) {
      dispatch(receivedCommunity(object.community));
    } else if (object.person) {
      dispatch(receivedUsers([object.person.person]));
    } else if (object.post) {
      dispatch(receivedPosts([object.post]));
    }

    dispatch(resolvedObject({ url, object }));

    return object;
  };

export function unfurlRedirectServiceIfNeeded(
  url: string,
  services?: string[],
): string {
  const potentialUrl = extractLemmyLinkFromPotentialFediRedirectService(
    url,
    services,
  );

  if (potentialUrl) return potentialUrl;

  return url;
}
