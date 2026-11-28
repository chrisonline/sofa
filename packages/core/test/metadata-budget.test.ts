import { beforeEach, describe, expect, test, vi } from "vitest";

import { titles } from "@sofa/db/schema";
import { clearAllTables, eq, insertTitle, testDb } from "@sofa/test/db";

const { mockGetMovieDetails } = vi.hoisted(() => ({
  mockGetMovieDetails: vi.fn<() => Promise<Record<string, unknown>>>(),
}));

vi.mock("@sofa/tmdb/client", () => ({
  getMovieDetails: mockGetMovieDetails,
  getRecommendations: async () => ({ results: [] }),
  getSimilar: async () => ({ results: [] }),
  getTvDetails: async () => {
    throw new Error("not used");
  },
  getTvSeasonDetails: async () => {
    throw new Error("not used");
  },
  getVideos: async () => ({ results: [] }),
}));
vi.mock("../src/availability", () => ({ refreshAvailability: async () => {} }));
vi.mock("../src/credits", () => ({ getCastForTitle: () => [], refreshCredits: async () => {} }));

import { refreshTitle } from "../src/metadata";

function movieDetails(budget: number, revenue: number) {
  return {
    id: 1,
    title: "Film",
    status: "Released",
    original_language: "en",
    poster_path: null,
    backdrop_path: null,
    genres: [],
    budget,
    revenue,
  };
}

beforeEach(() => {
  clearAllTables();
  insertTitle({ id: "m1", tmdbId: 1, type: "movie", title: "Film" });
});

describe("movie budget and revenue", () => {
  test("are stored on refresh", async () => {
    mockGetMovieDetails.mockResolvedValue(movieDetails(165_000_000, 701_700_000));
    await refreshTitle("m1");

    const row = testDb.select().from(titles).where(eq(titles.id, "m1")).get();
    expect(row?.budget).toBe(165_000_000);
    expect(row?.revenue).toBe(701_700_000);
  });

  test("TMDB's 0 (unknown) is stored as null", async () => {
    mockGetMovieDetails.mockResolvedValue(movieDetails(0, 0));
    await refreshTitle("m1");

    const row = testDb.select().from(titles).where(eq(titles.id, "m1")).get();
    expect(row?.budget).toBeNull();
    expect(row?.revenue).toBeNull();
  });
});
