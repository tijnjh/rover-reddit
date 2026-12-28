import { useEffect, useState } from "react";
import { useLocation } from "react-router";

/** Distance in one direction before anything moves, to ignore jitter */
const THRESHOLD = 24;

/** Hiding the bar makes the list taller, which moves the scroll offset here */
const BOTTOM_EDGE = 120;

/**
 * Whether the user is scrolling down through a feed or comments
 */
export default function useHideOnScroll(enabled: boolean) {
  const { pathname } = useLocation();
  const [hiddenOn, setHiddenOn] = useState<string>();

  useEffect(() => {
    if (!enabled) return;

    let list: HTMLElement | undefined;
    let last = 0;
    let travelled = 0;

    function onScroll({ target }: Event) {
      if (!(target instanceof HTMLElement)) return;
      if (!target.classList.contains("virtual-scroller")) return;

      const top = target.scrollTop;

      if (target !== list) {
        list = target;
        last = top;
        travelled = 0;
        return;
      }

      const delta = top - last;
      last = top;

      if (top <= THRESHOLD) {
        travelled = 0;
        setHiddenOn(undefined);
        return;
      }

      if (top + target.clientHeight > target.scrollHeight - BOTTOM_EDGE) return;

      travelled =
        Math.sign(delta) === Math.sign(travelled) ? travelled + delta : delta;

      if (travelled > THRESHOLD) setHiddenOn(pathname);
      else if (travelled < -THRESHOLD) setHiddenOn(undefined);
    }

    // Scroll events don't bubble
    document.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () =>
      document.removeEventListener("scroll", onScroll, { capture: true });
  }, [enabled, pathname]);

  // Going to another page always brings the bar back
  return enabled && hiddenOn === pathname;
}
