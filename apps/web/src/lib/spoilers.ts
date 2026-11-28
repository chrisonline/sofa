import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/lib/orpc/client";

export interface SpoilerSettings {
  enabled: boolean;
  blurImages: boolean;
  hideOverviews: boolean;
  hideTitles: boolean;
}

const DISABLED: SpoilerSettings = {
  enabled: false,
  blurImages: false,
  hideOverviews: false,
  hideTitles: false,
};

/**
 * The current user's spoiler protection settings. Each flag is already combined
 * with the master switch, so `blurImages` is only true when protection is on.
 * Until the preferences load, nothing is hidden.
 */
export function useSpoilerSettings(): SpoilerSettings {
  const { data } = useQuery({
    ...orpc.account.preferences.queryOptions(),
    staleTime: 5 * 60_000,
  });
  const spoilers = data?.spoilers;
  if (!spoilers?.enabled) return DISABLED;
  return {
    enabled: true,
    blurImages: spoilers.blurImages,
    hideOverviews: spoilers.hideOverviews,
    hideTitles: spoilers.hideTitles,
  };
}
