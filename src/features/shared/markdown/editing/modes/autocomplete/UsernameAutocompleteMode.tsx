import { Person, PersonView } from "threadiverse";

import { getTopAllSearchSort } from "#/helpers/threadiverse";
import useClient from "#/helpers/useClient";

import GenericAutocompleteMode, {
  AutocompleteModeProps,
} from "./GenericAutocompleteMode";

export default function UsernameAutocompleteMode(props: AutocompleteModeProps) {
  const client = useClient();

  async function fetchFn(searchTerm: string) {
    const { data: users } = await client.search({
      search_term: searchTerm,
      type_: "users",
      ...getTopAllSearchSort((await client.connect()).mode),
    });

    return (users as PersonView[]).map((u) => u.person);
  }

  function buildMd(item: Person) {
    // Reddit only notifies people mentioned like this, not with a link
    return `u/${item.name}`;
  }

  return (
    <GenericAutocompleteMode buildMd={buildMd} fetchFn={fetchFn} {...props} />
  );
}
