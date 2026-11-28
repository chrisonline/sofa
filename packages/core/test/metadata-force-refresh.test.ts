import { beforeEach, describe, expect, test, vi } from "vitest";

import { seasons, titles } from "@sofa/db/schema";
import { clearAllTables, eq, insertTitle, testDb } from "@sofa/test/db";

const { mockGetTvDetails, mockGetTvSeasonDetails, mockRefreshAvailability, mockRefreshCredits } =
  vi.hoisted(() => ({
    mockGetTvDetails: vi.fn<() => Promise<Record<string, unknown>>>(),
    mockGetTvSeasonDetails: vi.fn<(tmdbId: number, sn: number) => Promise<unknown>>(),
    mockRefreshAvailability: vi.fn<(titleId: string) => Promise<void>>(async () => {}),
    mockRefreshCredits: vi.fn<(titleId: string) => Promise<void>>(async () => {}),
  }));

vi.mock("@sofa/tmdb/client", () => ({
  getMovieDetails: async () => {
    throw new Error("not used");
  },
  getRecommendations: async () => ({ results: [] }),
  getSimilar: async () => ({ results: [] }),
  getTvDetails: mockGetTvDetails,
  getTvSeasonDetails: mockGetTvSeasonDetails,
  getVideos: async () => ({ results: [] }),
}));

vi.mock("../src/availability", () => ({ refreshAvailability: mockRefreshAvailability }));
vi.mock("../src/credits", () => ({
  getCastForTitle: () => [],
  refreshCredits: mockRefreshCredits,
}));

import { forceRefreshTitle, refreshTitle } from "../src/metadata";

function seedReturningShow() {
  insertTitle({ id: "tv-1", tmdbId: 10, type: "tv", title: "Old English Name" });
  for (const n of [1, 2, 3, 4]) {
    testDb
      .insert(seasons)
      .values({ id: `s${n}`, titleId: "tv-1", seasonNumber: n })
      .run();
  }
}

beforeEach(() => {
  clearAllTables();
  vi.clearAllMocks();
  mockGetTvDetails.mockImplementation(async () => ({
    id: 10,
    name: "Neuer deutscher Name",
    overview: "Deutsche Beschreibung",
    status: "Returning Series",
    number_of_seasons: 4,
    poster_path: null,
    backdrop_path: null,
    genres: [],
  }));
  mockGetTvSeasonDetails.mockImplementation(async (_tmdbId: number, sn: number) => ({
    season_number: sn,
    name: `Staffel ${sn}`,
    overview: null,
    poster_path: null,
    air_date: null,
    episodes: [],
  }));
});

describe("forceRefreshTitle", () => {
  test("re-fetches every season of a returning show", async () => {
    seedReturningShow();

    await forceRefreshTitle("tv-1");

    const fetched = mockGetTvSeasonDetails.mock.calls.map((c) => c[1]);
    expect(fetched.toSorted()).toEqual([1, 2, 3, 4]);
    const title = testDb.select().from(titles).where(eq(titles.id, "tv-1")).get();
    expect(title?.title).toBe("Neuer deutscher Name");
    expect(title?.overview).toBe("Deutsche Beschreibung");
    expect(mockRefreshAvailability).toHaveBeenCalledWith("tv-1");
    expect(mockRefreshCredits).toHaveBeenCalledWith("tv-1");
  });

  test("returns null for an unknown title", async () => {
    expect(await forceRefreshTitle("missing")).toBeNull();
  });

  test("a regular refresh still only fetches the latest seasons", async () => {
    seedReturningShow();

    await refreshTitle("tv-1");

    const fetched = mockGetTvSeasonDetails.mock.calls.map((c) => c[1]);
    expect(fetched.toSorted()).toEqual([3, 4]);
    expect(mockRefreshAvailability).not.toHaveBeenCalled();
  });
});
