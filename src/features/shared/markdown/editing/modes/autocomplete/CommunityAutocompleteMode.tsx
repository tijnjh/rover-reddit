import { Community, CommunityView } from "threadiverse";

import { getTopAllSearchSort } from "#/helpers/threadiverse";
import useClient from "#/helpers/useClient";

import GenericAutocompleteMode, {
  AutocompleteModeProps,
} from "./GenericAutocompleteMode";

export default function CommunityAutocomplete(props: AutocompleteModeProps) {
  const client = useClient();

  async function fetchFn(searchTerm: string) {
    const { data } = await client.search({
      search_term: searchTerm,
      type_: "communities",
      ...getTopAllSearchSort((await client.connect()).mode),
    });

    return (data as CommunityView[]).map((view) => view.community);
  }

  function buildMd(item: Community) {
    // Reddit links these itself
    return `r/${item.name}`;
  }

  return (
    <GenericAutocompleteMode buildMd={buildMd} fetchFn={fetchFn} {...props} />
  );
}
