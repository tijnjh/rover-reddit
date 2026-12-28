import { getPlatform } from "#/helpers/device";

import platformFetch from "./platformFetch";

export interface UploadOptions {
  /** @param progress From 0 to 1 */
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

/** @returns the HTTP status */
export default async function uploadForm(
  url: string,
  form: FormData,
  { onProgress, signal }: UploadOptions = {},
): Promise<number> {
  // fetch can't tell how far an upload is. Native platforms have to use it, as
  // they're subject to CORS otherwise.
  if (!onProgress || getPlatform() !== "web") {
    const response = await platformFetch(url, {
      method: "POST",
      body: form,
      credentials: "omit",
      signal,
    });
    return response.status;
  }

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => request.abort();

    request.upload.onprogress = ({ loaded, total }) => {
      if (total) onProgress(loaded / total);
    };
    request.onload = () => resolve(request.status);
    request.onerror = () => reject(new TypeError("NetworkError"));
    request.onabort = () => reject(new DOMException("Aborted", "AbortError"));
    request.onloadend = () => signal?.removeEventListener("abort", abort);

    request.open("POST", url);
    signal?.throwIfAborted();
    signal?.addEventListener("abort", abort);
    request.send(form);
  });
}
