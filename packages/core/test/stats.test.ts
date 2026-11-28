import { beforeEach, describe, expect, test } from "vitest";

import {
  episodes,
  genres,
  persons,
  titleCast,
  titleGenres,
  titles,
  userRatings,
} from "@sofa/db/schema";
import {
  clearAllTables,
  eq,
  insertEpisodeWatch,
  insertMovieWatch,
  insertRating,
  insertStatus,
  insertTitle,
  insertTvShow,
  insertUser,
  testDb,
} from "@sofa/test/db";

import { getSeriesProgress, getUserStatistics, lastMonths } from "../src/stats";

const USER = "user-1";
const TODAY = "2026-06-15";

beforeEach(() => {
  clearAllTables();
  insertUser(USER);
});

describe("getSeriesProgress", () => {
  test("counts aired and watched episodes and finds the next ones", () => {
    // 2 seasons × 3 episodes; the last two haven't aired yet
    const { episodeIds } = insertTvShow("tv-1", 1, 2, 3, {
      status: "Returning Series",
      airDates: [
        "2026-01-01",
        "2026-01-08",
        "2026-01-15",
        "2026-06-01",
        "2026-07-01",
        "2026-07-08",
      ],
    });
    testDb.update(episodes).set({ runtimeMinutes: 40 }).run();
    insertStatus(USER, "tv-1", "in_progress");
    insertEpisodeWatch(USER, episodeIds[0]!, new Date("2026-02-01T20:00:00Z"));
    insertEpisodeWatch(USER, episodeIds[1]!, new Date("2026-02-02T20:00:00Z"));

    const [show] = getSeriesProgress(USER, TODAY);

    expect(show).toMatchObject({
      id: "tv-1",
      userStatus: "watching",
      airedEpisodes: 4,
      watchedEpisodes: 2,
      totalEpisodes: 6,
      remainingMinutes: 80,
      nextEpisode: { seasonNumber: 1, episodeNumber: 3 },
      nextAiring: { seasonNumber: 2, episodeNumber: 2, airDate: "2026-07-01" },
    });
    expect(show?.lastWatchedAt?.toISOString()).toBe("2026-02-02T20:00:00.000Z");
  });

  test("a running show with everything aired watched is caught up", () => {
    const { episodeIds } = insertTvShow("tv-2", 2, 1, 2, {
      status: "Returning Series",
      airDates: ["2026-01-01", "2026-01-08"],
    });
    insertStatus(USER, "tv-2", "in_progress");
    for (const id of episodeIds) insertEpisodeWatch(USER, id);

    const [show] = getSeriesProgress(USER, TODAY);
    expect(show?.userStatus).toBe("caught_up");
    expect(show?.nextEpisode).toBeNull();
  });

  test("watchlist shows are included without progress; movies are not", () => {
    insertTvShow("tv-3", 3, 1, 2, { airDates: ["2026-01-01", "2026-01-08"] });
    insertStatus(USER, "tv-3", "watchlist");
    insertTitle({ id: "m-1", tmdbId: 4, type: "movie" });
    insertStatus(USER, "m-1", "watchlist");

    const result = getSeriesProgress(USER, TODAY);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ userStatus: "in_watchlist", watchedEpisodes: 0 });
  });
});

describe("getUserStatistics", () => {
  test("adds up movies, episodes, watch time, ratings and genres", () => {
    const now = new Date(2026, 5, 15);
    insertTitle({ id: "m-1", tmdbId: 10, type: "movie", title: "Film" });
    testDb.update(titles).set({ runtimeMinutes: 120 }).where(eq(titles.id, "m-1")).run();
    insertMovieWatch(USER, "m-1", new Date(2026, 5, 2));
    insertMovieWatch(USER, "m-1", new Date(2026, 4, 2)); // rewatch
    insertRating(USER, "m-1", 4);
    testDb
      .update(userRatings)
      .set({ ratedAt: new Date(2026, 5, 3) })
      .run();

    const { episodeIds } = insertTvShow("tv-1", 11, 1, 3, {
      title: "Show",
      status: "Ended",
      airDates: ["2025-01-01", "2025-01-08", "2025-01-15"],
    });
    testDb.update(episodes).set({ runtimeMinutes: 45 }).run();
    insertStatus(USER, "tv-1", "completed");
    for (const id of episodeIds) insertEpisodeWatch(USER, id, new Date(2026, 5, 10));

    testDb.insert(genres).values({ id: 18, name: "Drama" }).run();
    testDb.insert(titleGenres).values({ titleId: "m-1", genreId: 18 }).run();
    testDb.insert(titleGenres).values({ titleId: "tv-1", genreId: 18 }).run();

    // A main-cast actor in both titles, and a guest (billed 15th) in one
    testDb
      .insert(persons)
      .values([
        { id: "p-1", tmdbId: 1, name: "Lead" },
        { id: "p-2", tmdbId: 2, name: "Guest" },
      ])
      .run();
    testDb
      .insert(titleCast)
      .values([
        { titleId: "m-1", personId: "p-1", displayOrder: 0 },
        { titleId: "tv-1", personId: "p-1", displayOrder: 1 },
        { titleId: "tv-1", personId: "p-2", displayOrder: 15 },
      ])
      .run();

    const stats = getUserStatistics(USER, { period: "last12months", now });

    expect(stats.movies).toEqual({ watched: 1, watches: 2, minutes: 240 });
    expect(stats.episodes).toEqual({ watched: 3, watches: 3, minutes: 135 });
    expect(stats.series).toEqual({ started: 1, completed: 1 });
    expect(stats.ratings).toEqual({ count: 1, average: 4 });
    expect(stats.totalMinutes).toBe(375);
    expect(stats.topGenres).toEqual([{ name: "Drama", count: 2 }]);
    expect(stats.topSeries[0]).toMatchObject({ id: "tv-1", episodes: 3, minutes: 135 });

    expect(stats.topActors).toEqual([expect.objectContaining({ id: "p-1", count: 2 })]);

    expect(stats.granularity).toBe("month");
    expect(stats.activity).toHaveLength(12);
    expect(stats.activity.at(-1)).toEqual({
      bucket: "2026-06",
      movies: 1,
      episodes: 3,
      minutes: 255,
    });
    expect(stats.activity.at(-2)).toMatchObject({ bucket: "2026-05", movies: 1, episodes: 0 });

    // 2026-06-02 is a Tuesday, 2026-05-02 a Saturday, 2026-06-10 a Wednesday
    expect(stats.weekdays.map((w) => w.movies + w.episodes)).toEqual([0, 1, 3, 0, 0, 1, 0]);
    expect(stats.availableYears).toEqual([2026]);
  });

  test("this month only counts this month, by day", () => {
    insertTitle({ id: "m-1", tmdbId: 10, type: "movie" });
    insertMovieWatch(USER, "m-1", new Date(2026, 5, 2));
    insertMovieWatch(USER, "m-1", new Date(2026, 4, 2));

    const stats = getUserStatistics(USER, { period: "thisMonth", now: new Date(2026, 5, 15) });

    expect(stats.movies.watches).toBe(1);
    expect(stats.granularity).toBe("day");
    expect(stats.activity).toHaveLength(30);
    expect(stats.activity[1]).toMatchObject({ bucket: "2026-06-02", movies: 1 });
  });

  test("a past year is covered month by month", () => {
    insertTitle({ id: "m-1", tmdbId: 10, type: "movie" });
    insertMovieWatch(USER, "m-1", new Date(2024, 2, 5));
    insertMovieWatch(USER, "m-1", new Date(2026, 2, 5));

    const stats = getUserStatistics(USER, {
      period: "year",
      year: 2024,
      now: new Date(2026, 5, 15),
    });

    expect(stats.movies.watches).toBe(1);
    expect(stats.activity.map((a) => a.bucket)).toEqual(
      Array.from({ length: 12 }, (_, i) => `2024-${String(i + 1).padStart(2, "0")}`),
    );
    expect(stats.availableYears).toEqual([2026, 2024]);
  });

  test("all time switches to years for long histories", () => {
    insertTitle({ id: "m-1", tmdbId: 10, type: "movie" });
    insertMovieWatch(USER, "m-1", new Date(2022, 2, 5));
    insertMovieWatch(USER, "m-1", new Date(2026, 2, 5));

    const stats = getUserStatistics(USER, { period: "all", now: new Date(2026, 5, 15) });

    expect(stats.granularity).toBe("year");
    expect(stats.activity.map((a) => a.bucket)).toEqual(["2022", "2023", "2024", "2025", "2026"]);
    expect(stats.movies.watches).toBe(2);
    expect(stats.from).toBeNull();
  });

  test("a fully watched, ended show counts as completed even if stored as in progress", () => {
    const { episodeIds } = insertTvShow("tv-ended", 20, 1, 2, {
      status: "Ended",
      airDates: ["2020-01-01", "2020-01-08"],
    });
    insertStatus(USER, "tv-ended", "in_progress");
    for (const id of episodeIds) insertEpisodeWatch(USER, id);

    const { episodeIds: running } = insertTvShow("tv-running", 21, 1, 2, {
      status: "Returning Series",
      airDates: ["2020-01-01", "2020-01-08"],
    });
    insertStatus(USER, "tv-running", "in_progress");
    for (const id of running) insertEpisodeWatch(USER, id);

    // The running show is caught up, not completed
    expect(getUserStatistics(USER).series).toEqual({ started: 2, completed: 1 });
  });

  test("an empty account has zero totals and empty buckets", () => {
    const stats = getUserStatistics(USER, { now: new Date(2026, 0, 10) });
    expect(stats.totalMinutes).toBe(0);
    expect(stats.ratings.average).toBeNull();
    expect(stats.activity.length).toBeGreaterThan(0);
    expect(stats.activity.every((m) => m.movies === 0 && m.episodes === 0)).toBe(true);
    expect(stats.availableYears).toEqual([]);
  });
});

describe("lastMonths", () => {
  test("crosses year boundaries", () => {
    expect(lastMonths(3, new Date(2026, 0, 20))).toEqual(["2025-11", "2025-12", "2026-01"]);
  });
});
