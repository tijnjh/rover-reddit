export function getUploadErrorMessage(error: unknown) {
  if (!(error instanceof Error)) return "Unknown error";

  if (error.message.startsWith("NetworkError"))
    return "Issue with network connectivity, or upload was too large";

  return error.message;
}
