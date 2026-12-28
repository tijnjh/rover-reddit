import {
  controversialSortToDuration,
  isControversialSort,
} from "./controversialSorts";
import { convertDurationToSeconds } from "./durations";
import { isTopSort, topSortToDuration } from "./topSorts";

/** Kept apart from useFeedSort, which imports the sort menus this is used by */
export function isTimeBoundedSort(sort: string) {
  if (isControversialSort(sort))
    return (
      convertDurationToSeconds(controversialSortToDuration(sort)) !== undefined
    );

  if (isTopSort(sort))
    return convertDurationToSeconds(topSortToDuration(sort)) !== undefined;
}
