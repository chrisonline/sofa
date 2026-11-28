import { WATCH_REGION } from "@sofa/config";
import {
  ensurePlatformForTmdbProvider,
  getAvailabilityForTitle,
  getTitleIdsWithOffersOutsideRegion,
  replaceAvailabilityTransaction,
} from "@sofa/db/queries/availability";
import { markEnrichmentChecked } from "@sofa/db/queries/metadata";
import { getTitleById } from "@sofa/db/queries/title";
import type { titleAvailability } from "@sofa/db/schema";
import { createLogger } from "@sofa/logger";
import { getWatchProviders } from "@sofa/tmdb/client";

const log = createLogger("availability");

/** Fetch where a title can be streamed, rented or bought in `region` (WATCH_REGION). */
export async function refreshAvailability(titleId: string, region = WATCH_REGION) {
  const title = getTitleById(titleId);
  if (!title) return;

  const data = await getWatchProviders(title.tmdbId, title.type);
  const regional = data.results?.[region];
  const now = new Date();
  const offerTypes = ["flatrate", "rent", "buy", "free", "ads"] as const;

  const allOfferRows: (typeof titleAvailability.$inferInsert)[] = [];
  if (regional) {
    for (const offerType of offerTypes) {
      const providers = regional[offerType];
      if (!providers) continue;
      for (const p of providers) {
        const platformId = ensurePlatformForTmdbProvider(
          p.provider_id,
          p.provider_name ?? "",
          p.logo_path ?? null,
        );
        allOfferRows.push({
          titleId,
          platformId,
          offerType,
          region,
          lastFetchedAt: now,
        });
      }
    }
  }

  replaceAvailabilityTransaction(titleId, allOfferRows);
  markEnrichmentChecked(titleId, "availability", now);

  if (!regional) {
    log.debug(`No ${region} providers for title ${titleId}; cleared cached offers`);
    return;
  }

  const total = offerTypes.reduce((n, t) => n + (regional[t]?.length ?? 0), 0);
  log.debug(`Refreshed ${region} availability for title ${titleId}: ${total} offers`);
}

export function getAvailability(titleId: string) {
  return getAvailabilityForTitle(titleId);
}

/** Titles (from `titleIds`) whose stored offers come from a region other than WATCH_REGION. */
export function getTitleIdsWithOtherRegionOffers(titleIds: string[], region = WATCH_REGION) {
  return getTitleIdsWithOffersOutsideRegion(titleIds, region);
}
