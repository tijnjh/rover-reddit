import { ResponseError } from "threadiverse";

export class RedditError extends ResponseError {
  constructor(code: string, status?: number, reason?: string) {
    super(code, { status });
    this.message =
      MESSAGES[code] ??
      (reason ? `${reason} (${code})` : `Reddit error: ${code}`);
  }
}

const MESSAGES: Record<string, string> = {
  missing_client_id: "Add your Reddit client ID under Log in first.",
  invalid_client_id: "Reddit rejected the client ID.",
  logged_out: "Your Reddit session expired. Please log in again.",
  state_mismatch: "Login could not be verified. Please try again.",
  image_processing:
    "Reddit is still processing your image. Check your profile in a moment before trying again.",
  upload_failed: "Reddit rejected the image.",
  access_denied: "Reddit login was cancelled.",
};
