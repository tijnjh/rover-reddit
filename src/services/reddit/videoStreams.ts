/**
 * Reddit's MP4 files have no sound: audio is only in the signed HLS playlist.
 * Posts keep the MP4 URL, so saving and sharing still get a single file, and
 * this maps it to the playlist for playback.
 */
const streams = new Map<string, string>();

export function rememberVideoStream(url: string, stream: string) {
  streams.set(url, stream);
}

export const videoStreamFor = (url: string) => streams.get(url);
