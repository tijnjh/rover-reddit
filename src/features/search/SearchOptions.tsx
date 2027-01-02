import {
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
} from "@ionic/react";
import {
  albumsOutline,
  arrowForward,
  personOutline,
  searchOutline,
} from "ionicons/icons";

import useSubredditSuggestions from "#/features/community/titleSearch/useSubredditSuggestions";
import ItemIcon from "#/features/labels/img/ItemIcon";
import useRedditUrlHandler from "#/features/shared/useRedditUrlHandler";
import {
  buildSearchCommunitiesLink,
  buildSearchPostsLink,
  buildUserLinkFromHandle,
} from "#/helpers/appLinkBuilder";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import {
  parseRedditLink,
  RedditLinkTarget,
  subredditRoute,
} from "#/services/reddit/links";

import AutoResolvePostComment from "./AutoResolvePostComment";

function describeTarget(target: RedditLinkTarget) {
  switch (target.type) {
    case "community":
      return `r/${target.name}`;
    case "user":
      return `u/${target.name}`;
    default:
      return target.type;
  }
}

export default function SearchOptions({ search }: { search: string }) {
  const buildLink = useBuildGeneralBrowseLink();
  const { openRedditLink } = useRedditUrlHandler();
  const target = parseRedditLink(search);
  const subreddit = target?.type === "community" ? target.name : search;
  const username =
    target?.type === "user" ? target.name : search.replace(/^@/, "");
  const suggestions = useSubredditSuggestions(
    !target || target.type === "community" ? subreddit : "",
  );
  const permalink = target?.type === "post" || target?.type === "comment";

  return (
    <>
      <IonList inset>
        {target && (
          <IonItem onClick={(e) => openRedditLink(search, e)} detail button>
            <IonIcon icon={arrowForward} color="primary" slot="start" />
            <IonLabel>Go to {describeTarget(target)}</IonLabel>
          </IonItem>
        )}
        <IonItem routerLink={buildSearchPostsLink(search)}>
          <IonIcon icon={albumsOutline} color="primary" slot="start" />
          <IonLabel className="ion-text-nowrap">Posts with “{search}”</IonLabel>
        </IonItem>
        {!permalink && (
          <>
            <IonItem routerLink={buildSearchCommunitiesLink(subreddit)}>
              <IonIcon icon={searchOutline} color="primary" slot="start" />
              <IonLabel className="ion-text-nowrap">
                Subreddits with “{subreddit}”
              </IonLabel>
            </IonItem>
            <IonItem
              routerLink={`/search/users/${encodeURIComponent(username)}`}
            >
              <IonIcon icon={personOutline} color="primary" slot="start" />
              <IonLabel className="ion-text-nowrap">
                Users with “{username}”
              </IonLabel>
            </IonItem>
            {!target && /^\w+$/.test(search) && (
              <IonItem routerLink={buildLink(subredditRoute(search))}>
                <IonIcon icon={arrowForward} color="primary" slot="start" />
                <IonLabel>Go to r/{search}</IonLabel>
              </IonItem>
            )}
            {!target && /^[\w-]+$/.test(username) && (
              <IonItem
                routerLink={buildLink(buildUserLinkFromHandle(username))}
              >
                <IonIcon icon={arrowForward} color="primary" slot="start" />
                <IonLabel>Go to u/{username}</IonLabel>
              </IonItem>
            )}
          </>
        )}
      </IonList>
      {permalink && <AutoResolvePostComment url={search} />}
      {!!suggestions.length && (
        <IonList inset>
          <IonListHeader>Subreddits</IonListHeader>
          {suggestions.map(({ community }) => (
            <IonItem
              key={community.id}
              routerLink={buildLink(subredditRoute(community.name))}
            >
              <ItemIcon item={community} slot="start" />
              <IonLabel className="ion-text-nowrap">{community.name}</IonLabel>
            </IonItem>
          ))}
        </IonList>
      )}
    </>
  );
}
