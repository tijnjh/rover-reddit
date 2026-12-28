import { IonLoading } from "@ionic/react";
import { useState } from "react";

import useAppToast from "#/helpers/useAppToast";
import { useAppDispatch } from "#/store";

import { useTemporarySelectedAccount } from "./modal/contents/TemporarySelectedAccountContext";
import { getUploadErrorMessage } from "./uploadErrorMessage";
import { uploadImage, UploadImageContext } from "./uploadImageSlice";

export default function useUploadImage(context: UploadImageContext) {
  const dispatch = useAppDispatch();
  const presentToast = useAppToast();
  const [imageUploading, setImageUploading] = useState(false);
  const { account } = useTemporarySelectedAccount();

  return {
    jsx: <IonLoading isOpen={imageUploading} message="Uploading image..." />,
    uploadImage: async (image: File) => {
      setImageUploading(true);

      try {
        return await dispatch(uploadImage(image, context, account));
      } catch (error) {
        presentToast({
          message: `Problem uploading image: ${getUploadErrorMessage(error)}. Please try again.`,
          color: "danger",
          fullscreen: true,
          duration: 5_000,
        });

        throw error;
      } finally {
        setImageUploading(false);
      }
    },
  };
}
