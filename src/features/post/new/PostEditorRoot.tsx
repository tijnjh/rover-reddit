import {
  IonButton,
  IonButtons,
  IonContent,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNavLink,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  IonTitle,
  IonToggle,
  IonToolbar,
} from "@ionic/react";
import { startCase } from "es-toolkit";
import { cameraOutline } from "ionicons/icons";
import { useEffect, useMemo, useState } from "react";

import AppHeader from "#/features/shared/AppHeader";
import { deletePendingImageUploads } from "#/features/shared/markdown/editing/uploadImageSlice";
import useUploadImage from "#/features/shared/markdown/editing/useUploadImage";
import { buildPostLink } from "#/helpers/appLinkBuilder";
import { useOnPaste } from "#/helpers/clipboard";
import { isAndroid } from "#/helpers/device";
import { displayHandle } from "#/helpers/displayHandle";
import { getRemoteHandle } from "#/helpers/lemmy";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import { buildPostCreated, postEdited } from "#/helpers/toastMessages";
import { isUrlImage, isValidUrl } from "#/helpers/url";
import useAppToast from "#/helpers/useAppToast";
import useClient from "#/helpers/useClient";
import { useOptimizedIonRouter } from "#/helpers/useOptimizedIonRouter";
import { getRedditReason } from "#/services/reddit/errors";
import { LinkFlair } from "#/services/reddit/RedditClient";
import { useAppDispatch } from "#/store";

import { receivedPosts } from "../postSlice";
import LinkFlairItem from "./LinkFlairItem";
import NewPostText from "./NewPostText";
import PhotoPreview from "./PhotoPreview";
import { PostEditorProps } from "./PostEditor";

import styles from "./PostEditorRoot.module.css";

type PostType = "media" | "link" | "text";

const MAX_TITLE_LENGTH = 300;

export default function PostEditorRoot({
  setCanDismiss,
  dismiss,
  ...props
}: PostEditorProps) {
  const dispatch = useAppDispatch();
  const { uploadImage } = useUploadImage("post-content");
  const router = useOptimizedIonRouter();
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();

  const { onKeyUpDown: onKeyUpDownPaste, onPaste: onPasteUrl } =
    useOnPaste("url");

  const community =
    "existingPost" in props
      ? props.existingPost.community
      : props.community?.community;

  if (!community) throw new Error("community must be defined");

  const existingPost = "existingPost" in props ? props.existingPost : undefined;

  const isImage = useMemo(
    () =>
      existingPost?.post.url &&
      isUrlImage(existingPost.post.url, existingPost.post.url_content_type),
    [existingPost],
  );

  const initialImage = isImage ? existingPost!.post.url : undefined;

  const initialPostType = (() => {
    if (!existingPost) return "media";

    if (initialImage) return "media";

    if (existingPost.post.url) return "link";

    return "text";
  })();

  const initialTitle = existingPost?.post.name ?? "";

  const initialUrl = initialImage ? "" : (existingPost?.post.url ?? "");

  const initialText = existingPost?.post.body ?? "";

  const initialNsfw = existingPost?.post.nsfw ?? false;

  const initialSpoiler = existingPost?.post.spoiler ?? false;

  const [postType, setPostType] = useState<PostType>(initialPostType);
  const client = useClient();
  const presentToast = useAppToast();
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [url, setUrl] = useState(initialUrl);
  const [text, setText] = useState(initialText);
  const [nsfw, setNsfw] = useState(initialNsfw);
  const [spoiler, setSpoiler] = useState(initialSpoiler);
  const [sendReplies, setSendReplies] = useState(true);
  const [flair, setFlair] = useState<LinkFlair | undefined>();

  const [photoUrl, setPhotoUrl] = useState(initialImage ?? "");
  const [photoPreviewURL, setPhotoPreviewURL] = useState<string | undefined>(
    initialImage,
  );
  const [photoUploading, setPhotoUploading] = useState(false);

  useEffect(() => {
    return () => {
      if (!photoPreviewURL) return;

      URL.revokeObjectURL(photoPreviewURL);
    };
  }, [photoPreviewURL]);

  useEffect(() => {
    setCanDismiss(
      initialPostType === postType &&
        text === initialText &&
        title === initialTitle &&
        url === initialUrl &&
        photoPreviewURL === initialImage &&
        initialNsfw === nsfw &&
        initialSpoiler === spoiler &&
        !flair,
    );
  }, [
    initialPostType,
    postType,
    setCanDismiss,
    text,
    title,
    url,
    photoPreviewURL,
    initialText,
    initialTitle,
    initialUrl,
    initialImage,
    initialNsfw,
    nsfw,
    initialSpoiler,
    spoiler,
    flair,
  ]);

  function canSubmit() {
    if (!title) return false;
    if (existingPost) return true;

    switch (postType) {
      case "link":
        if (!url) return false;
        break;

      case "media":
        if (!photoUrl) return false;
        break;
    }

    return true;
  }

  async function submit() {
    if (!community) return;

    // super hacky, I know... but current value submitted
    // from child is needed for submit
    const text = await new Promise<string>((resolve) =>
      setText((text) => {
        resolve(text);
        return text;
      }),
    );

    const postUrl = (() => {
      switch (postType) {
        case "link":
          return url || undefined;
        case "media":
          return photoUrl || undefined;
        default:
          return;
      }
    })();

    let errorMessage: string | undefined;

    if (!title) {
      errorMessage = "Please add a title to your post.";
    } else if (
      !existingPost &&
      postType === "link" &&
      (!url || !isValidUrl(url, { allowRelative: false }))
    ) {
      errorMessage =
        "Please add a valid URL to your post (start with https://).";
    } else if (!existingPost && postType === "media" && !photoUrl) {
      errorMessage = "Please add a photo to your post.";
    } else if (!canSubmit()) {
      errorMessage =
        "It looks like you're missing some information to submit this post. Please double check.";
    }

    if (errorMessage) {
      presentToast({
        message: errorMessage,
        color: "warning",
        fullscreen: true,
      });

      return;
    }

    setLoading(true);

    let postResponse;

    const payload = {
      name: title,
      url: postUrl,
      body: text,
      nsfw,
      spoiler,
    };

    try {
      if (existingPost) {
        postResponse = await client.editPost({
          post_id: existingPost.post.id,
          ...payload,
        });
      } else {
        postResponse = await client.createPost({
          community_id: community.id,
          sendReplies,
          flair,
          ...payload,
        });
      }
    } catch (error) {
      presentToast({
        message: `Problem submitting your post. ${getRedditReason(error) ?? "Please try again."}`,
        color: "danger",
        fullscreen: true,
      });

      throw error;
    } finally {
      setLoading(false);
    }

    dispatch(receivedPosts([postResponse.post_view]));

    if (existingPost) presentToast(postEdited);
    else
      presentToast(
        buildPostCreated((e, dismiss) => {
          router.push(
            buildGeneralBrowseLink(
              buildPostLink(
                postResponse.post_view.community,
                postResponse.post_view.post,
              ),
            ),
          );

          dismiss();
        }),
      );

    setCanDismiss(true);

    dismiss();
  }

  async function receivedImage(image: File) {
    setPhotoPreviewURL(URL.createObjectURL(image));
    setPhotoUploading(true);

    let imageUrl;

    // On Samsung devices, upload from photo picker will return DOM error on upload without timeout 🤬
    if (isAndroid()) await new Promise((resolve) => setTimeout(resolve, 250));

    try {
      imageUrl = await uploadImage(image);
    } catch (error) {
      clearImage();

      throw error;
    } finally {
      setPhotoUploading(false);
    }

    dispatch(
      deletePendingImageUploads((img) => {
        if (img._context !== "post-content") return false;

        return img.url !== imageUrl;
      }),
    );

    setPhotoUrl(imageUrl);
  }

  function clearImage() {
    setPhotoUrl("");
    setPhotoPreviewURL(undefined);
  }

  const postButtonDisabled = loading || !canSubmit();

  return (
    <>
      <AppHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={() => dismiss()}>Cancel</IonButton>
          </IonButtons>
          <IonTitle>
            {existingPost
              ? "Edit Post"
              : `${postType === "media" ? "Photo" : startCase(postType)} Post`}
          </IonTitle>
          <IonButtons slot="end">
            {loading ? (
              <IonSpinner />
            ) : (
              <IonButton
                color={postButtonDisabled ? "medium" : undefined}
                strong
                type="submit"
                disabled={postButtonDisabled}
                onClick={submit}
              >
                {existingPost ? "Save" : "Post"}
              </IonButton>
            )}
          </IonButtons>
        </IonToolbar>
        {!existingPost && (
          <IonToolbar>
            <IonSegment
              className={styles.segment}
              value={postType}
              onIonChange={(e) => setPostType(e.target.value as PostType)}
            >
              <IonSegmentButton value="media">Photo</IonSegmentButton>
              <IonSegmentButton value="link">Link</IonSegmentButton>
              <IonSegmentButton value="text">Text</IonSegmentButton>
            </IonSegment>
          </IonToolbar>
        )}
      </AppHeader>
      <IonContent color="light-bg">
        <div className={styles.container}>
          <IonList>
            <IonItem>
              <IonInput
                className={styles.ionInputTitle}
                value={title}
                readonly={!!existingPost}
                onIonInput={(e) => setTitle(e.detail.value ?? "")}
                placeholder="Title"
                counter
                inputMode="text"
                autocapitalize="on"
                autocorrect
                spellCheck
                maxlength={MAX_TITLE_LENGTH}
                counterFormatter={(inputLength, maxLength) =>
                  `${maxLength - inputLength}`
                }
              />
            </IonItem>
            {!existingPost && postType === "media" && (
              <>
                <label htmlFor="media-upload-post">
                  <IonItem>
                    <IonLabel color="primary">
                      <IonIcon
                        className={styles.cameraIcon}
                        icon={cameraOutline}
                      />{" "}
                      Choose Photo
                    </IonLabel>

                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/gif"
                      id="media-upload-post"
                      className={styles.hiddenInput}
                      onInput={(e) => {
                        const image = (e.target as HTMLInputElement).files?.[0];
                        if (!image) return;

                        receivedImage(image);

                        // Allow next upload attempt
                        (e.target as HTMLInputElement).value = "";
                      }}
                    />
                  </IonItem>
                </label>
                {photoPreviewURL && (
                  <IonItem>
                    <PhotoPreview
                      src={photoPreviewURL}
                      loading={photoUploading}
                    />
                  </IonItem>
                )}
              </>
            )}
            {!existingPost && postType === "link" && (
              <IonItem>
                <IonInput
                  placeholder="https://aspca.org"
                  inputMode="url"
                  clearInput
                  value={url}
                  onIonInput={(e) => setUrl(e.detail.value ?? "")}
                  onPaste={onPasteUrl}
                  onKeyUp={onKeyUpDownPaste}
                  onKeyDown={onKeyUpDownPaste}
                />
              </IonItem>
            )}
            {!existingPost && (
              <LinkFlairItem
                communityId={community.id}
                flair={flair}
                setFlair={setFlair}
              />
            )}
            <IonItem>
              <IonToggle
                checked={nsfw}
                onIonChange={(e) => setNsfw(e.detail.checked)}
              >
                <IonText color="medium">NSFW</IonText>
              </IonToggle>
            </IonItem>
            <IonItem>
              <IonToggle
                checked={spoiler}
                onIonChange={(e) => setSpoiler(e.detail.checked)}
              >
                <IonText color="medium">Spoiler</IonText>
              </IonToggle>
            </IonItem>
            {!existingPost && (
              <IonItem>
                <IonToggle
                  checked={sendReplies}
                  onIonChange={(e) => setSendReplies(e.detail.checked)}
                >
                  <IonText color="medium">Inbox Replies</IonText>
                </IonToggle>
              </IonItem>
            )}
            {/* Reddit only allows editing the text of text posts */}
            {(!existingPost || initialPostType === "text") && (
              <IonNavLink
                routerDirection="forward"
                component={() => (
                  <NewPostText
                    value={text}
                    setValue={setText}
                    onSubmit={submit}
                    editing={"existingPost" in props}
                    dismiss={dismiss}
                  />
                )}
              >
                <IonItem detail>
                  <IonLabel
                    color={!text ? "medium" : undefined}
                    className="ion-text-nowrap"
                  >
                    {!text ? "Text (optional)" : text}
                  </IonLabel>
                </IonItem>
              </IonNavLink>
            )}
          </IonList>

          <div className={styles.postingIn}>
            Posting in {displayHandle(getRemoteHandle(community))}
          </div>
        </div>
      </IonContent>
    </>
  );
}
