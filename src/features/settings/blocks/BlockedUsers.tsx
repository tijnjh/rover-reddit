import {
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonLoading,
  useIonAlert,
} from "@ionic/react";
import { useState } from "react";
import { Person } from "threadiverse";

import { ListHeader } from "#/features/settings/shared/formatting";
import { RemoveItemButton } from "#/features/shared/ListEditor";
import { blockUser, getUser } from "#/features/user/userSlice";
import { getBlockUserErrorMessage } from "#/helpers/errorMessages";
import { getHandle } from "#/helpers/lemmy";
import useAppToast from "#/helpers/useAppToast";
import { useAppDispatch, useAppSelector } from "#/store";

export default function BlockedUsers() {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [presentAlert] = useIonAlert();
  const presentToast = useAppToast();

  const users = useAppSelector(
    (state) => state.site.response?.my_user?.person_blocks,
  );

  const sortedUsers = users
    ?.slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  async function setBlocked(user: Person, blocked: boolean) {
    setLoading(true);

    try {
      await dispatch(blockUser(blocked, user.id));
    } catch (error) {
      presentToast({
        color: "danger",
        message: getBlockUserErrorMessage(error, user),
      });

      throw error;
    } finally {
      setLoading(false);
    }
  }

  const remove = (user: Person) => setBlocked(user, false);

  async function blockByName(input: string) {
    const username = input.trim().replace(/^\/?u\//i, "");
    if (!username) return;

    let user;
    setLoading(true);

    try {
      ({
        person_view: { person: user },
      } = await dispatch(getUser(username)));
    } catch (error) {
      presentToast({ color: "danger", message: `Couldn't find u/${username}` });
      throw error;
    } finally {
      setLoading(false);
    }

    await setBlocked(user, true);
  }

  function add() {
    presentAlert({
      message: "Block User",
      inputs: [{ name: "username", placeholder: "Username" }],
      buttons: [
        {
          text: "Block",
          handler: ({ username }) => {
            blockByName(username);
          },
        },
        "Cancel",
      ],
    });
  }

  return (
    <>
      <ListHeader>
        <IonLabel>Blocked Users</IonLabel>
      </ListHeader>

      <IonList inset>
        {sortedUsers?.map((user) => (
          <IonItemSliding key={user.id}>
            <IonItemOptions side="end" onIonSwipe={() => remove(user)}>
              <IonItemOption
                color="danger"
                expandable
                onClick={() => remove(user)}
              >
                Unblock
              </IonItemOption>
            </IonItemOptions>
            <IonItem>
              <IonLabel>{getHandle(user)}</IonLabel>
              <RemoveItemButton />
            </IonItem>
          </IonItemSliding>
        ))}
        <IonItem onClick={add} button detail={false}>
          <IonLabel color="primary">Add User</IonLabel>
        </IonItem>
      </IonList>

      <IonLoading isOpen={loading} />
    </>
  );
}
