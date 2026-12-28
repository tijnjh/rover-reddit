import React from "react";
import { CommentView, PostView } from "threadiverse";

import { OVoteDisplayMode } from "#/services/db/types";
import { useAppSelector } from "#/store";

import HideVoteMode from "./HideVoteMode";
import SeparateVoteMode from "./SeparateVoteMode";
import TotalVoteMode from "./TotalVoteMode";

export interface VoteProps {
  item: PostView | CommentView;
  className?: string;
  disabled?: boolean;
}

export default function Vote(props: VoteProps): React.ReactNode {
  const voteDisplayMode = useAppSelector(
    (state) => state.settings.appearance.voting.voteDisplayMode,
  );

  const thing = "comment" in props.item ? props.item.comment : props.item.post;
  if (thing.scoreHidden)
    return props.disabled ? null : <HideVoteMode {...props} />;

  switch (voteDisplayMode) {
    case OVoteDisplayMode.Separate:
      return <SeparateVoteMode {...props} />;

    case OVoteDisplayMode.Hide:
      // the icon is only shown with hidden vote mode for clicking to vote
      if (props.disabled) return;

      return <HideVoteMode {...props} />;

    case OVoteDisplayMode.Total: {
      return <TotalVoteMode {...props} />;
    }
  }
}
