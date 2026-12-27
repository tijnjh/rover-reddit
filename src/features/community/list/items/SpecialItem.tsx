import { IonIcon, IonItem } from "@ionic/react";
import { home, shieldCheckmark, trendingUp } from "ionicons/icons";

import { allPosts } from "#/features/icons";
import { attributedPreventOnClickNavigationBug } from "#/helpers/ionic";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";

import listStyles from "../ResolvedCommunitiesList.module.css";

interface SpecialItemProps {
  type: "home" | "all" | "local" | "mod";
  line: boolean | undefined;
  className?: string;
}

export default function SpecialItem({
  type,
  line,
  className,
}: SpecialItemProps) {
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();

  return (
    <IonItem
      routerLink={buildGeneralBrowseLink(`/${type}`)}
      detail={false}
      {...attributedPreventOnClickNavigationBug}
      lines={line ? "inset" : "none"}
      className={className}
    >
      <IonIcon
        className={listStyles.subIcon}
        icon={getIcon(type)}
        style={{ background: getIconBg(type) }}
        slot="start"
      />
      <div className={listStyles.content}>
        {getTitle(type)}
        <aside>{getDescription(type)}</aside>
      </div>
    </IonItem>
  );
}

function getTitle(type: SpecialItemProps["type"]) {
  switch (type) {
    case "home":
      return "Home";
    case "all":
      return "All Posts";
    case "local":
      return "Popular Posts";
    case "mod":
      return "Moderator Posts";
  }
}

function getIcon(type: SpecialItemProps["type"]) {
  switch (type) {
    case "home":
      return home;
    case "all":
      return allPosts;
    case "local":
      return trendingUp;
    case "mod":
      return shieldCheckmark;
  }
}

function getIconBg(type: SpecialItemProps["type"]) {
  switch (type) {
    case "home":
      return "#fc1463";
    case "all":
      return "#00cc2c";
    case "local":
      return "#0a84ff";
    case "mod":
      return "#464646";
  }
}

function getDescription(type: SpecialItemProps["type"]) {
  switch (type) {
    case "home":
      return "Posts from subscriptions";
    case "all":
      return "Posts across all subreddits";
    case "local":
      return "Most popular posts across Reddit";
    case "mod":
      return "Posts from moderated subreddits";
  }
}
