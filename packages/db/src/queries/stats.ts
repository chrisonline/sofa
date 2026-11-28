import { and, count, countDistinct, desc, eq, gte, sql } from "drizzle-orm";

import { db } from "../client";
import {
  episodes,
  genres,
  seasons,
  titleGenres,
  titles,
  userEpisodeWatches,
  userMovieWatches,
  userRatings,
  userTitleStatus,
} from "../schema";

// ─── Series progress ────────────────────────────────────────────────

/** Every TV show in the user's library with its stored status. */
export function getLibraryTvTitles(userId: string) {
  return db
    .select({
      id: titles.id,
      title: titles.title,
      posterPath: titles.posterPath,
      posterThumbHash: titles.posterThumbHash,
      tmdbStatus: titles.status,
      userStatus: userTitleStatus.status,
      addedAt: userTitleStatus.addedAt,
    })
    .from(userTitleStatus)
    .innerJoin(titles, and(eq(userTitleStatus.titleId, titles.id), eq(titles.type, "tv")))
    .where(eq(userTitleStatus.userId, userId))
    .all();
}

// ─── Statistics ─────────────────────────────────────────────────────

export function getMovieWatchTotals(userId: string) {
  return db
    .select({
      watches: count(),
      titles: countDistinct(userMovieWatches.titleId),
      minutes: sql<number>`coalesce(sum(${titles.runtimeMinutes}), 0)`,
    })
    .from(userMovieWatches)
    .innerJoin(titles, eq(userMovieWatches.titleId, titles.id))
    .where(eq(userMovieWatches.userId, userId))
    .get();
}

export function getEpisodeWatchTotals(userId: string) {
  return db
    .select({
      watches: count(),
      episodes: countDistinct(userEpisodeWatches.episodeId),
      series: countDistinct(seasons.titleId),
      minutes: sql<number>`coalesce(sum(${episodes.runtimeMinutes}), 0)`,
    })
    .from(userEpisodeWatches)
    .innerJoin(episodes, eq(userEpisodeWatches.episodeId, episodes.id))
    .innerJoin(seasons, eq(episodes.seasonId, seasons.id))
    .where(eq(userEpisodeWatches.userId, userId))
    .get();
}

export function getCompletedSeriesCount(userId: string): number {
  return (
    db
      .select({ n: count() })
      .from(userTitleStatus)
      .innerJoin(titles, and(eq(userTitleStatus.titleId, titles.id), eq(titles.type, "tv")))
      .where(and(eq(userTitleStatus.userId, userId), eq(userTitleStatus.status, "completed")))
      .get()?.n ?? 0
  );
}

export function getRatingTotals(userId: string) {
  return db
    .select({
      count: count(),
      average: sql<number | null>`avg(${userRatings.ratingStars})`,
    })
    .from(userRatings)
    .where(eq(userRatings.userId, userId))
    .get();
}

/** Watches per calendar month (server local time, "YYYY-MM") since `since`. */
export function getMonthlyMovieWatches(userId: string, since: Date) {
  const month = sql<string>`strftime('%Y-%m', ${userMovieWatches.watchedAt}, 'unixepoch', 'localtime')`;
  return db
    .select({
      month,
      count: count(),
      minutes: sql<number>`coalesce(sum(${titles.runtimeMinutes}), 0)`,
    })
    .from(userMovieWatches)
    .innerJoin(titles, eq(userMovieWatches.titleId, titles.id))
    .where(and(eq(userMovieWatches.userId, userId), gte(userMovieWatches.watchedAt, since)))
    .groupBy(month)
    .all();
}

/** Watches per calendar month (server local time, "YYYY-MM") since `since`. */
export function getMonthlyEpisodeWatches(userId: string, since: Date) {
  const month = sql<string>`strftime('%Y-%m', ${userEpisodeWatches.watchedAt}, 'unixepoch', 'localtime')`;
  return db
    .select({
      month,
      count: count(),
      minutes: sql<number>`coalesce(sum(${episodes.runtimeMinutes}), 0)`,
    })
    .from(userEpisodeWatches)
    .innerJoin(episodes, eq(userEpisodeWatches.episodeId, episodes.id))
    .where(and(eq(userEpisodeWatches.userId, userId), gte(userEpisodeWatches.watchedAt, since)))
    .groupBy(month)
    .all();
}

/** Genres of the titles the user has watched (movies, and shows with a watched episode). */
export function getTopWatchedGenres(userId: string, limit: number) {
  const watchedTitles = sql`(
    select ${userMovieWatches.titleId} as titleId from ${userMovieWatches}
      where ${userMovieWatches.userId} = ${userId}
    union
    select ${seasons.titleId} from ${userEpisodeWatches}
      join ${episodes} on ${episodes.id} = ${userEpisodeWatches.episodeId}
      join ${seasons} on ${seasons.id} = ${episodes.seasonId}
      where ${userEpisodeWatches.userId} = ${userId}
  )`;
  return db
    .select({ name: genres.name, count: countDistinct(titleGenres.titleId) })
    .from(titleGenres)
    .innerJoin(genres, eq(titleGenres.genreId, genres.id))
    .where(sql`${titleGenres.titleId} in ${watchedTitles}`)
    .groupBy(genres.name)
    .orderBy(desc(countDistinct(titleGenres.titleId)), genres.name)
    .limit(limit)
    .all();
}

/** Shows with the most watched episodes. */
export function getTopWatchedSeries(userId: string, limit: number) {
  const episodeCount = countDistinct(userEpisodeWatches.episodeId);
  return db
    .select({
      id: titles.id,
      title: titles.title,
      posterPath: titles.posterPath,
      posterThumbHash: titles.posterThumbHash,
      episodes: episodeCount,
      minutes: sql<number>`coalesce(sum(${episodes.runtimeMinutes}), 0)`,
    })
    .from(userEpisodeWatches)
    .innerJoin(episodes, eq(userEpisodeWatches.episodeId, episodes.id))
    .innerJoin(seasons, eq(episodes.seasonId, seasons.id))
    .innerJoin(titles, eq(seasons.titleId, titles.id))
    .where(eq(userEpisodeWatches.userId, userId))
    .groupBy(titles.id)
    .orderBy(desc(episodeCount), titles.title)
    .limit(limit)
    .all();
}
