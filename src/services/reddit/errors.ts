import { NotFoundError, ResponseError } from "threadiverse";

export class RedditError extends ResponseError {
  constructor(code: string, status?: number, reason?: string) {
    super(code, { status });
    this.message =
      MESSAGES[code] ??
      (reason ? `${reason} (${code})` : `Reddit error: ${code}`);
  }
}

/** Screens tell this apart from errors that are worth retrying */
export function notFound(message: string) {
  const error = new NotFoundError("not_found");
  error.message = message;
  return error;
}

/** What Reddit said is wrong, unlike network and server errors */
export function getRedditReason(error: unknown): string | undefined {
  if (error instanceof RedditError && !(error.status! >= 500))
    return error.message;
}

const MESSAGES: Record<string, string> = {
  missing_client_id: "Add your Reddit client ID under Log in first.",
  invalid_client_id: "Reddit rejected the client ID.",
  oauth_failed: "Reddit login failed. Please try again.",
  logged_out: "Your Reddit session expired. Please log in again.",
  state_mismatch: "Login could not be verified. Please try again.",
  image_processing:
    "Reddit is still processing your image. Check your profile in a moment before trying again.",
  upload_failed: "Reddit rejected the image.",
  image_lost:
    "Reddit couldn't place an image in the text. Try removing it and adding it again.",
  access_denied: "Reddit login was cancelled.",
};
