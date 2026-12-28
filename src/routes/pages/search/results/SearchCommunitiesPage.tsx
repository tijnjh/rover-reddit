import useRequiredParams from "#/helpers/useRequiredParams";

import CommunitiesResultsPage from "../CommunitiesResultsPage";

export default function SearchCommunitiesPage() {
  const { search } = useRequiredParams<{ search: string }>();

  return <CommunitiesResultsPage search={search} />;
}
