import { IonItem, IonLabel, IonList } from "@ionic/react";

import { MaxWidthContainer } from "#/features/shared/AppContent";
import { buildSearchPostsLink } from "#/helpers/appLinkBuilder";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";

interface CommunitySearchResultsProps {
  community: string;
  query: string;
}

export default function CommunitySearchResults({
  community,
  query,
}: CommunitySearchResultsProps) {
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();

  return (
    <MaxWidthContainer>
      <IonList inset>
        <IonItem
          routerLink={buildGeneralBrowseLink(
            `/c/${community}${buildSearchPostsLink(query)}`,
          )}
        >
          <IonLabel>
            Search posts on r/{community} for “{query}”
          </IonLabel>
        </IonItem>
        <IonItem routerLink={buildSearchPostsLink(query)}>
          <IonLabel>Search all of Reddit for “{query}”</IonLabel>
        </IonItem>
      </IonList>
    </MaxWidthContainer>
  );
}
