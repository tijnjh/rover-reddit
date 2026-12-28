import {
  IonBackButton,
  IonButtons,
  IonItem,
  IonLabel,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import type { PersonView } from "threadiverse";

import Feed, { FetchFn } from "#/features/feed/Feed";
import ItemIcon from "#/features/labels/img/ItemIcon";
import AppHeader from "#/features/shared/AppHeader";
import { buildUserLink } from "#/helpers/appLinkBuilder";
import { AppPage } from "#/helpers/AppPage";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import useClient from "#/helpers/useClient";
import useRequiredParams from "#/helpers/useRequiredParams";
import FeedContent from "#/routes/pages/shared/FeedContent";
import { LIMIT } from "#/services/lemmy";

export default function SearchUsersPage() {
  const { search } = useRequiredParams<{ search: string }>();
  const client = useClient();
  const buildLink = useBuildGeneralBrowseLink();
  const fetchFn: FetchFn<PersonView> = async (page_cursor, options) => {
    const response = await client.search(
      {
        type_: "users",
        search_term: search,
        page_cursor,
        limit: LIMIT,
      },
      options,
    );
    return { ...response, data: response.data as PersonView[] };
  };
  return (
    <AppPage>
      <AppHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton text="Search" defaultHref="/search" />
          </IonButtons>
          <IonTitle>“{search}”</IonTitle>
        </IonToolbar>
      </AppHeader>
      <FeedContent>
        <Feed
          fetchFn={fetchFn}
          getIndex={(item) => item.person.id}
          renderCustomEmptyContent={() => (
            <div className="ion-padding ion-text-center">No matching users</div>
          )}
          renderItemContent={({ person }) => (
            <IonItem routerLink={buildLink(buildUserLink(person))}>
              <ItemIcon item={person} slot="start" />
              <IonLabel>u/{person.name}</IonLabel>
            </IonItem>
          )}
        />
      </FeedContent>
    </AppPage>
  );
}
