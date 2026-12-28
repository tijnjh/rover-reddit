import { noop, uniqueId } from "es-toolkit/compat";
import { useEffect, useRef, useState } from "react";

import {
  activeAccountSelector,
  getInstanceFromHandle,
} from "#/features/auth/authSelectors";
import { useTemporarySelectedAccount } from "#/features/shared/markdown/editing/modal/contents/TemporarySelectedAccountContext";
import { getUploadErrorMessage } from "#/features/shared/markdown/editing/uploadErrorMessage";
import useAppToast from "#/helpers/useAppToast";
import { getClient } from "#/services/client";
import { _uploadImage } from "#/services/lemmy";
import {
  splitTrailingImages,
  uploadMarkdown,
} from "#/services/reddit/commentImages";
import {
  embeddedMediaUrl,
  rememberUpload,
} from "#/services/reddit/embeddedMedia";
import { useAppSelector } from "#/store";

import useCommentImages from "./useCommentImages";

export interface Attachment {
  id: string;
  /** The image on the device, or on Reddit if it was already in the comment */
  src: string;
  /** How the comment refers to the image. Undefined until it's uploaded. */
  markdown?: string;
  /** From 0 to 1 */
  progress: number;
  failed?: boolean;
}

interface Upload {
  image: File;
  src: string;
  /** Reddit only accepts images uploaded by whoever posts the comment */
  handle: string;
  controller: AbortController;
  /** Resolves to the markdown */
  result: Promise<string>;
}

export type Attachments = ReturnType<typeof useAttachments>;

/** Text to edit, with the images below it apart */
export function splitComment(content: string) {
  return splitTrailingImages(content, embeddedMediaUrl);
}

const join = (text: string, images: string[]) =>
  [text.trimEnd(), ...images].filter(Boolean).join("\n\n");

/**
 * The images below the text of a comment. They upload in the background, while
 * the user keeps on writing.
 */
export default function useAttachments(
  community: string | undefined,
  existing: { src: string; markdown: string }[] = [],
) {
  const presentToast = useAppToast();
  const activeAccount = useAppSelector(activeAccountSelector);
  const account = useTemporarySelectedAccount().account ?? activeAccount;
  const { allowed, getRefusal } = useCommentImages(community);

  const [initial] = useState(() =>
    existing.map((image): Attachment => ({
      ...image,
      id: uniqueId("attachment"),
      progress: 1,
    })),
  );
  const [items, setItems] = useState(initial);
  const uploadsRef = useRef(new Map<string, Upload>());

  useEffect(() => {
    const uploads = uploadsRef.current;
    return () => {
      for (const { controller } of uploads.values()) controller.abort();
    };
  }, []);

  function update(id: string, changes: Partial<Attachment>) {
    setItems((items) =>
      items.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  }

  function upload(id: string, image: File, src: string) {
    if (!account) throw new Error("Account is not valid/signed in");

    const controller = new AbortController();
    const instance = getInstanceFromHandle(account.handle);

    const result = (async () => {
      try {
        const { mediaId } = await _uploadImage(
          instance,
          getClient(instance, account.jwt),
          image,
          {
            signal: controller.signal,
            onProgress: (progress) => update(id, { progress }),
          },
        );
        const markdown = uploadMarkdown(mediaId!, image.type);
        rememberUpload(mediaId!, src);
        update(id, { markdown });

        return markdown;
      } catch (error) {
        if (!controller.signal.aborted) {
          update(id, { failed: true });
          presentToast({
            message: `Problem uploading image: ${getUploadErrorMessage(error)}`,
            color: "danger",
            fullscreen: true,
          });
        }
        throw error;
      }
    })();
    result.catch(noop); // only `compose` needs to know

    const started = { image, src, controller, result, handle: account.handle };
    uploadsRef.current.set(id, started);

    return started;
  }

  function restart(id: string, { image, src, controller }: Upload) {
    controller.abort();
    update(id, { failed: false, progress: 0, markdown: undefined });
    return upload(id, image, src);
  }

  /** Tells why not when an image can't be added */
  function checkAllowed(type?: string) {
    const refusal = getRefusal(type);
    if (!refusal) return true;

    presentToast({ message: refusal, color: "warning", fullscreen: true });
    return false;
  }

  return {
    items,
    allowed,
    checkAllowed,

    /** Whether images were added or removed */
    changed:
      items.length !== initial.length ||
      items.some((item, index) => item.id !== initial[index]!.id),

    add: (images: File[]) => {
      for (const image of images) {
        if (!checkAllowed(image.type)) return;

        const id = uniqueId("attachment");
        const src = URL.createObjectURL(image);
        setItems((items) => [...items, { id, src, progress: 0 }]);
        upload(id, image, src);
      }
    },

    remove: (id: string) => {
      const removed = uploadsRef.current.get(id);
      uploadsRef.current.delete(id);
      removed?.controller.abort();
      setItems((items) => items.filter((item) => item.id !== id));
    },

    retry: (id: string) => {
      const failed = uploadsRef.current.get(id);
      if (failed) restart(id, failed);
    },

    /** The comment as it's going to look, even if images aren't uploaded yet */
    preview: (text: string) =>
      join(
        text,
        items.map(({ src }) => `![](${src})`),
      ),

    /** The comment to post. Waits for uploads, and retries failed ones. */
    compose: async (text: string) => {
      const images = await Promise.all(
        items.map(async ({ id, markdown, failed }) => {
          let current = uploadsRef.current.get(id);
          if (!current) return markdown;
          if (failed || current.handle !== account?.handle)
            current = restart(id, current);

          try {
            return await current.result;
          } catch (error) {
            // Removed in the meantime
            if (!uploadsRef.current.has(id)) return;
            throw error;
          }
        }),
      );

      return join(
        text,
        images.filter((image) => image !== undefined),
      );
    },
  };
}
