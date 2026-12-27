import { IonIcon, IonItem } from "@ionic/react";
import { chevronDown, chevronUp } from "ionicons/icons";

import ItemIcon from "#/features/labels/img/ItemIcon";
import { ActionButton } from "#/features/post/actions/ActionButton";
import { cx } from "#/helpers/css";
import { attributedPreventOnClickNavigationBug } from "#/helpers/ionic";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import type { Multireddit } from "#/services/reddit/convert";

import listStyles from "../ResolvedCommunitiesList.module.css";
import toggleStyles from "./CommunityListItem.module.css";
import styles from "./MultiredditItem.module.css";

interface MultiredditItemProps {
  multireddit: Multireddit;
  expanded: boolean;
  onToggle: () => void;
  line: boolean | undefined;
  className?: string;
}

export default function MultiredditItem({
  multireddit,
  expanded,
  onToggle,
  line,
  className,
}: MultiredditItemProps) {
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();

  return (
    <IonItem
      {...attributedPreventOnClickNavigationBug}
      routerLink={buildGeneralBrowseLink(
        `/m/${multireddit.owner}/${multireddit.name}`,
      )}
      detail={false}
      lines={line ? "inset" : "none"}
      className={className}
    >
      <ItemIcon item={multireddit.title} size={28} slot="start" />
      <div className={cx(listStyles.content, styles.content)}>
        {multireddit.title}
        <aside>{multireddit.subreddits.join(", ")}</aside>
      </div>
      <ActionButton
        slot="end"
        aria-label={`${expanded ? "Hide" : "Show"} communities in ${multireddit.title}`}
        aria-expanded={expanded}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onToggle();
        }}
      >
        <IonIcon
          className={toggleStyles.toggleIcon}
          icon={expanded ? chevronUp : chevronDown}
        />
      </ActionButton>
    </IonItem>
  );
}
