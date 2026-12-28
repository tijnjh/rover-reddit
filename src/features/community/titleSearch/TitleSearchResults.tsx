import { IonItem, IonList } from "@ionic/react";
import { use, useEffect, useRef, useState } from "react";

import { TitleSearchContext } from "./TitleSearchProvider";

import styles from "./TitleSearchResults.module.css";

export default function TitleSearchResults() {
  const { searching, setSearching, results, index, select, search } =
    use(TitleSearchContext);
  const [viewportHeight, setViewportHeight] = useState(
    document.documentElement.clientHeight,
  );
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!searching) return;
    const updateViewport = () => {
      if (!window.visualViewport || !contentRef.current) return;
      setViewportHeight(
        window.visualViewport.height -
          contentRef.current.getBoundingClientRect().top -
          16,
      );
    };
    updateViewport();
    window.visualViewport?.addEventListener("resize", updateViewport);
    return () =>
      window.visualViewport?.removeEventListener("resize", updateViewport);
  }, [searching]);

  useEffect(() => {
    contentRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [index, search]);

  if (!searching) return null;
  return (
    <div
      className={styles.backdrop}
      onClick={() => setSearching(false)}
      slot="fixed"
    >
      <div
        className={styles.keyboardContent}
        ref={contentRef}
        style={{ maxHeight: `${viewportHeight}px` }}
      >
        <div className={styles.contents} onClick={(e) => e.stopPropagation()}>
          <IonList role="listbox" aria-label="Jump to subreddit">
            {results.map((result, i) => (
              <IonItem
                button
                detail={false}
                role="option"
                aria-selected={index === i}
                key={result.route}
                onClick={() => select(result)}
              >
                {result.label}
              </IonItem>
            ))}
            {!results.length && /^\/?(?:r\/)?\w+$/i.test(search.trim()) && (
              <IonItem button detail={false} onClick={() => select()}>
                Go to r/{search.trim().replace(/^\/?r\//i, "")}
              </IonItem>
            )}
          </IonList>
        </div>
      </div>
    </div>
  );
}
