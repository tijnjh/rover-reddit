import { IonItem, IonLabel, IonText, useIonActionSheet } from "@ionic/react";
import { useEffect, useState } from "react";

import useClient from "#/helpers/useClient";
import { LinkFlair } from "#/services/reddit/RedditClient";

interface LinkFlairItemProps {
  communityId: number;
  flair: LinkFlair | undefined;
  setFlair: (flair: LinkFlair | undefined) => void;
}

export default function LinkFlairItem({
  communityId,
  flair,
  setFlair,
}: LinkFlairItemProps) {
  const client = useClient();
  const [presentActionSheet] = useIonActionSheet();
  const [flairs, setFlairs] = useState<LinkFlair[]>([]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const flairs = await client.getLinkFlairs(communityId);
        if (!cancelled) setFlairs(flairs);
      } catch (error) {
        // Reddit says so when posting without flair isn't allowed
        console.warn("Couldn't load flairs", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [client, communityId]);

  if (!flairs.length) return null;

  function selectFlair() {
    presentActionSheet({
      header: "Post Flair",
      buttons: [
        ...flairs.map((option) => ({
          text: option.text,
          role: option.id === flair?.id ? "selected" : undefined,
          handler: () => setFlair(option),
        })),
        ...(flair
          ? [
              {
                text: "Remove Flair",
                role: "destructive",
                handler: () => setFlair(undefined),
              },
            ]
          : []),
        { text: "Cancel", role: "cancel" },
      ],
    });
  }

  return (
    <IonItem button detail onClick={selectFlair}>
      <IonLabel>Flair</IonLabel>
      <IonText slot="end" color="medium">
        {flair?.text ?? "None"}
      </IonText>
    </IonItem>
  );
}
