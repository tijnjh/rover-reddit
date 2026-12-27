import { IonItem } from "@ionic/react";

import { cx } from "#/helpers/css";
import { attributedPreventOnClickNavigationBug } from "#/helpers/ionic";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";

import listStyles from "../ResolvedCommunitiesList.module.css";
import styles from "./MultiredditItem.module.css";

interface MultiredditMemberItemProps {
  name: string;
  line: boolean | undefined;
  className?: string;
}

export default function MultiredditMemberItem({
  name,
  line,
  className,
}: MultiredditMemberItemProps) {
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();

  return (
    <IonItem
      {...attributedPreventOnClickNavigationBug}
      routerLink={buildGeneralBrowseLink(`/c/${name}`)}
      detail={false}
      lines={line ? "inset" : "none"}
      className={cx(styles.member, className)}
    >
      <div className={cx(listStyles.content, styles.memberName)}>{name}</div>
    </IonItem>
  );
}
