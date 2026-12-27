import { IonIcon } from "@ionic/react";
import { ellipsisVertical } from "ionicons/icons";
import { ComponentProps } from "react";

import { ellipsisCircles } from "#/features/icons";
import { isIosTheme } from "#/helpers/device";

export default function HeaderEllipsisIcon(
  props: ComponentProps<typeof IonIcon>,
) {
  return (
    <IonIcon
      {...props}
      icon={isIosTheme() ? ellipsisCircles : ellipsisVertical}
      className={props.className}
    />
  );
}
