import { IonItemDivider } from "@ionic/react";

import { cx } from "#/helpers/css";
import { useAppSelector } from "#/store";

import CommunityListItem from "./items/CommunityListItem";
import MultiredditItem from "./items/MultiredditItem";
import MultiredditMemberItem from "./items/MultiredditMemberItem";
import SpecialItem from "./items/SpecialItem";
import { ItemType } from "./ResolvedCommunitiesList";

import sharedStyles from "#/features/shared/shared.module.css";
import styles from "./ResolvedCommunitiesList.module.css";

interface ItemProps {
  item: ItemType;
  line: boolean | undefined;
}

export default function Item({ item, line }: ItemProps) {
  const favorites = useAppSelector((state) => state.community.favorites);

  switch (item.type) {
    case "separator":
      return (
        <IonItemDivider className={cx(sharedStyles.maxWidth, styles.separator)}>
          {item.value}
        </IonItemDivider>
      );
    case "all":
    case "home":
    case "local":
    case "mod":
      return (
        <SpecialItem
          type={item.type}
          line={line}
          className={sharedStyles.maxWidth}
        />
      );
    case "community":
    case "favorite":
      return (
        <CommunityListItem
          community={item.value}
          favorites={favorites}
          removeAction={item.type === "favorite" ? "favorite" : "follow"}
          line={line}
          className={sharedStyles.maxWidth}
        />
      );
    case "multireddit":
      return (
        <MultiredditItem
          multireddit={item.value}
          expanded={item.expanded}
          onToggle={item.onToggle}
          line={line}
          className={sharedStyles.maxWidth}
        />
      );
    case "multireddit-member":
      return (
        <MultiredditMemberItem
          name={item.value}
          line={line}
          className={sharedStyles.maxWidth}
        />
      );
    case "custom":
      return item.children;
  }
}
