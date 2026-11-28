import { beforeEach, describe, expect, test, vi } from "vitest";

import { platforms, titleAvailability, titles } from "@sofa/db/schema";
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

import { refreshAvailability } from "../src/availability";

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

  test("keeps the logo of a platform that groups several providers", async () => {
    insertTitle({ id: "tv-3", tmdbId: 203, type: "tv", title: "Show 3" });
    insertPlatform({ id: "netflix", tmdbProviderIds: [8, 1796], logoPath: "/netflix.png" });
    getWatchProviders.mockImplementation(async () => ({
      results: {
        US: {
          flatrate: [
            { provider_id: 1796, provider_name: "Netflix with Ads", logo_path: "/ads.png" },
          ],
        },
      },
    }));

    await refreshAvailability("tv-3");

    const platform = testDb.select().from(platforms).where(eq(platforms.id, "netflix")).get();
    expect(platform?.logoPath).toBe("/netflix.png");
  });

  test("updates the logo of a single-provider platform", async () => {
    insertTitle({ id: "tv-4", tmdbId: 204, type: "tv", title: "Show 4" });
    insertPlatform({ id: "solo", tmdbProviderId: 350, logoPath: "/old.png" });
    getWatchProviders.mockImplementation(async () => ({
      results: {
        US: { flatrate: [{ provider_id: 350, provider_name: "Apple TV+", logo_path: "/new.png" }] },
      },
    }));

    await refreshAvailability("tv-4");

    const platform = testDb.select().from(platforms).where(eq(platforms.id, "solo")).get();
    expect(platform?.logoPath).toBe("/new.png");
  });

  test("records availabilityCheckedAt even when TMDB has no providers", async () => {
    insertTitle({ id: "movie-2", tmdbId: 102, type: "movie", title: "Movie 2" });

    await refreshAvailability("movie-2");

    const row = testDb.select().from(titles).where(eq(titles.id, "movie-2")).get();
    expect(row?.availabilityCheckedAt).toBeInstanceOf(Date);
  });
});
