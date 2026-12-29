import type { ApolloCache } from "@apollo/client";
import { revalidateSSRPages } from "utils/revalidateSSRPage";
import { SSR_PAGES } from "utils/ssrPages";

// Clear every search variant, including lists unmounted during editing.
export function invalidateConcertLists(cache: ApolloCache<unknown>) {
  cache.evict({ id: "ROOT_QUERY", fieldName: "concerts" });
}

export function revalidateConcertPages() {
  return revalidateSSRPages(
    SSR_PAGES.HOME,
    SSR_PAGES.CONCERTS_CALENDAR,
    SSR_PAGES.PAST_CONCERTS,
    SSR_PAGES.CONCERTS_ID
  );
}
