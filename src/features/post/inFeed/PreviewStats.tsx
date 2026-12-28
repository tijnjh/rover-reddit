import { chatbubbleOutline } from "ionicons/icons";
import { PostView } from "threadiverse";

import Ago from "#/features/labels/Ago";
import Vote from "#/features/labels/vote/Vote";
import Stat from "#/features/post/detail/Stat";
import TimeStat from "#/features/post/detail/TimeStat";
import { formatNumber } from "#/helpers/number";
import { useAppSelector } from "#/store";

import styles from "./PreviewStats.module.css";

interface PreviewStatsProps {
  post: PostView;
}

export default function PreviewStats({ post }: PreviewStatsProps) {
  const highlightNewComments = useAppSelector(
    (state) => state.settings.general.comments.highlightNewComments,
  );

  const unread = post.unread_comments;
  const showUnread =
    highlightNewComments && !!post.read_comments_at && unread > 0;

  return (
    <div className={styles.container}>
      <Vote item={post} />
      <Stat
        icon={chatbubbleOutline}
        iconClassName={showUnread ? styles.unreadIcon : undefined}
      >
        {formatNumber(post.post.comments)}
        {showUnread && (
          <span className={styles.unreadPill}>+{formatNumber(unread)}</span>
        )}
      </Stat>
      <TimeStat>
        <Ago date={post.post.published_at} />
      </TimeStat>
    </div>
  );
}
