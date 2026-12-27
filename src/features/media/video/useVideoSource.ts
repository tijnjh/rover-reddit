import type Hls from "hls.js";
import { useEffect, useState } from "react";

import { videoStreamFor } from "#/services/reddit/videoStreams";

// Only trust WebKit here: Chromium also claims support, but fails to play
// Reddit's playlists
const playsHlsNatively =
  navigator.vendor.startsWith("Apple") &&
  !!document
    .createElement("video")
    .canPlayType("application/vnd.apple.mpegurl");

/**
 * Picks what a <video> should load for `url`.
 *
 * Outside WebKit, hls.js feeds the element instead of `src`.
 * `ready` is false until it has taken over the element: calling play() before
 * then would be undone by the element reloading.
 */
export default function useVideoSource(
  videoRef: React.RefObject<HTMLVideoElement | undefined>,
  url: string,
): { src: string | undefined; ready: boolean } {
  const stream = videoStreamFor(url);
  const hlsJsStream = playsHlsNatively ? undefined : stream;

  const [attached, setAttached] = useState<string>();
  const [failed, setFailed] = useState<string>();

  useEffect(() => {
    if (!hlsJsStream) return;

    let destroyed = false;
    let hls: Hls | undefined;

    const fail = () => {
      hls?.destroy();
      if (!destroyed) setFailed(hlsJsStream);
    };

    import("hls.js")
      .then(({ default: Hls }) => {
        const video = videoRef.current;
        if (destroyed || !video) return;
        if (!Hls.isSupported()) return fail();

        hls = new Hls({ maxBufferLength: 10 });
        hls.on(Hls.Events.ERROR, (_, { fatal }) => {
          if (fatal) fail();
        });
        hls.loadSource(hlsJsStream);
        hls.attachMedia(video);
        setAttached(hlsJsStream);
      })
      .catch(fail);

    return () => {
      destroyed = true;
      hls?.destroy();
    };
  }, [hlsJsStream, videoRef]);

  // Silent, but better than nothing
  if (!stream || failed === stream) return { src: url, ready: true };

  if (playsHlsNatively) return { src: stream, ready: true };

  return { src: undefined, ready: attached === stream };
}
