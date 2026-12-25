import { ResponseError } from "threadiverse";

export class RedditError extends ResponseError {
  constructor(code: string, status?: number) {
    super(code, { status });
    this.message = MESSAGES[code] ?? `Reddit error: ${code}`;
  }
}

const MESSAGES: Record<string, string> = {
  missing_client_id: "Add your Reddit client ID under Log in first.",
  invalid_client_id: "Reddit rejected the client ID.",
  logged_out: "Your Reddit session expired. Please log in again.",
  state_mismatch: "Login could not be verified. Please try again.",
  access_denied: "Reddit login was cancelled.",
};
