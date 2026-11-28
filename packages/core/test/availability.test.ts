import { beforeEach, describe, expect, test, vi } from "vitest";

import { titleAvailability, titles } from "@sofa/db/schema";
import {
  clearAllTables,
  eq,
  insertPlatform,
  insertTitle,
  insertTitleAvailability,
  testDb,
} from "@sofa/test/db";

const { getWatchProviders } = vi.hoisted(() => ({
  getWatchProviders: vi.fn<() => Promise<{ results: Record<string, unknown> }>>(async () => ({
    results: {},
  })),
}));

vi.mock("@sofa/tmdb/client", () => ({
  getWatchProviders,
}));

import { getTitleIdsWithOtherRegionOffers, refreshAvailability } from "../src/availability";

beforeEach(() => {
  clearAllTables();
  getWatchProviders.mockImplementation(async () => ({ results: {} }));
});

describe("refreshAvailability", () => {
  test("clears stale US offers when TMDB returns no US availability", async () => {
    insertTitle({ id: "movie-1", tmdbId: 101, type: "movie", title: "Movie" });
    const platformId = insertPlatform({ id: "p-1", tmdbProviderId: 8 });
    insertTitleAvailability("movie-1", platformId);

    await refreshAvailability("movie-1");

    const offers = testDb
      .select()
      .from(titleAvailability)
      .where(eq(titleAvailability.titleId, "movie-1"))
      .all();

    expect(offers).toHaveLength(0);
  });

  test("stores offers for the requested region only", async () => {
    insertTitle({ id: "tv-1", tmdbId: 201, type: "tv", title: "Show" });
    getWatchProviders.mockImplementation(async () => ({
      results: {
        US: { flatrate: [{ provider_id: 8, provider_name: "Netflix", display_priority: 1 }] },
        AT: { flatrate: [{ provider_id: 337, provider_name: "Disney Plus", display_priority: 1 }] },
      },
    }));

    await refreshAvailability("tv-1", "AT");

    const offers = testDb
      .select()
      .from(titleAvailability)
      .where(eq(titleAvailability.titleId, "tv-1"))
      .all();
    expect(offers).toHaveLength(1);
    expect(offers[0]?.region).toBe("AT");
  });

  test("removes offers left from a previous region", async () => {
    insertTitle({ id: "tv-2", tmdbId: 202, type: "tv", title: "Show 2" });
    const platformId = insertPlatform({ id: "p-us", tmdbProviderId: 8 });
    insertTitleAvailability("tv-2", platformId);
    expect(getTitleIdsWithOtherRegionOffers(["tv-2"], "AT")).toEqual(["tv-2"]);

    await refreshAvailability("tv-2", "AT");

    const offers = testDb
      .select()
      .from(titleAvailability)
      .where(eq(titleAvailability.titleId, "tv-2"))
      .all();
    expect(offers).toHaveLength(0);
    expect(getTitleIdsWithOtherRegionOffers(["tv-2"], "AT")).toEqual([]);
  });

  test("records availabilityCheckedAt even when TMDB has no providers", async () => {
    insertTitle({ id: "movie-2", tmdbId: 102, type: "movie", title: "Movie 2" });

    await refreshAvailability("movie-2");

    const row = testDb.select().from(titles).where(eq(titles.id, "movie-2")).get();
    expect(row?.availabilityCheckedAt).toBeInstanceOf(Date);
  });
});
