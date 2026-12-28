import { IonButton, IonButtons, IonIcon } from "@ionic/react";
import { chevronDown, close } from "ionicons/icons";
import React, { use, useLayoutEffect, useRef, useState } from "react";

import AppTitle, { AppTitleHandle } from "#/features/shared/AppTitle";
import { cx } from "#/helpers/css";
import { isIosTheme } from "#/helpers/device";
import { findCurrentPage } from "#/helpers/ionic";

import { TitleSearchContext } from "./TitleSearchProvider";

import styles from "./TitleSearch.module.css";

const TITLE_CLASS = "title-search-opener";

export function openTitleSearch() {
  findCurrentPage()
    ?.closest(".ion-page")
    ?.querySelector<HTMLElement>(`.${TITLE_CLASS}`)
    ?.click();
}

interface TitleSearchProps extends React.PropsWithChildren {
  name: string;

  ref?: React.RefObject<AppTitleHandle | undefined>;
}

export default function TitleSearch({ name, children, ref }: TitleSearchProps) {
  const {
    search,
    setSearch,
    searching,
    setSearching,
    select,
    completion,
    index,
    setIndex,
    results,
  } = use(TitleSearchContext);
  const searchRef = useRef<HTMLInputElement>(null);
  const [complete, setComplete] = useState(false);
  const value = complete && completion ? completion : search;

  useLayoutEffect(() => {
    if (searching) searchRef.current?.focus();
  }, [searching]);

  useLayoutEffect(() => {
    if (value.length > search.length)
      searchRef.current?.setSelectionRange(search.length, value.length);
  }, [search, value]);

  if (searching) {
    return (
      <>
        <AppTitle appRef={ref}>
          <input
            className={styles.input}
            ref={searchRef}
            placeholder="Subreddit..."
            aria-label="Jump to subreddit"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={value}
            onChange={(e) => {
              const event = e.nativeEvent as InputEvent;
              setComplete(
                !event.isComposing && !event.inputType?.startsWith("delete"),
              );
              setSearch(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (
                results.length &&
                (e.key === "ArrowDown" || e.key === "ArrowUp")
              ) {
                e.preventDefault();
                setIndex(
                  (index + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                    results.length,
                );
                return;
              }
              if (e.key === "Escape" || e.key === "Tab") {
                setSearching(false);
              }

              if (e.key === "Enter") select();
            }}
            enterKeyHint="go"
          />
        </AppTitle>

        <IonButtons slot="end">
          <IonButton aria-label="Cancel" onClick={() => setSearching(false)}>
            {isIosTheme() ? (
              "Cancel"
            ) : (
              <IonIcon icon={close} slot="icon-only" />
            )}
          </IonButton>
        </IonButtons>
      </>
    );
  }

  return (
    <>
      <AppTitle fullPadding={75} appRef={ref}>
        <button
          type="button"
          onClick={() => setSearching(true)}
          className={cx(styles.titleContents, TITLE_CLASS)}
        >
          <span>{name}</span>{" "}
          <IonIcon className={styles.dropdownIcon} icon={chevronDown} />
        </button>
      </AppTitle>
      {children}
    </>
  );
}
