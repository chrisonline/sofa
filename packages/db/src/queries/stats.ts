import { and, count, countDistinct, desc, eq, gte, lt, min, type SQL, sql } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

import { db } from "../client";
import {
  episodes,
  genres,
  persons,
  seasons,
  titleCast,
  titleGenres,
  titles,
  userEpisodeWatches,
  userMovieWatches,
  userRatings,
  userTitleStatus,
} from "../schema";

/** Half-open time range [from, to); a missing bound means unbounded. */
export interface DateRange {
  from: Date | null;
  to: Date | null;
}

function inRange(column: SQLiteColumn, range: DateRange): SQL[] {
  const conditions: SQL[] = [];
  if (range.from) conditions.push(gte(column, range.from));
  if (range.to) conditions.push(lt(column, range.to));
  return conditions;
}

function localTime(column: SQLiteColumn, format: string) {
  return sql<string>`strftime(${format}, ${column}, 'unixepoch', 'localtime')`;
}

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

export function getMovieWatchTotals(userId: string, range: DateRange) {
  return db
    .select({
      watches: count(),
      titles: countDistinct(userMovieWatches.titleId),
      minutes: sql<number>`coalesce(sum(${titles.runtimeMinutes}), 0)`,
    })
    .from(userMovieWatches)
    .innerJoin(titles, eq(userMovieWatches.titleId, titles.id))
    .where(and(eq(userMovieWatches.userId, userId), ...inRange(userMovieWatches.watchedAt, range)))
    .get();
}

export function getEpisodeWatchTotals(userId: string, range: DateRange) {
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
    .where(
      and(eq(userEpisodeWatches.userId, userId), ...inRange(userEpisodeWatches.watchedAt, range)),
    )
    .get();
}

export function getRatingTotals(userId: string, range: DateRange) {
  return db
    .select({
      count: count(),
      average: sql<number | null>`avg(${userRatings.ratingStars})`,
    })
    .from(userRatings)
    .where(and(eq(userRatings.userId, userId), ...inRange(userRatings.ratedAt, range)))
    .get();
}

/** Earliest movie or episode watch of the user, if any. */
export function getFirstWatchDate(userId: string): Date | null {
  const movie = db
    .select({ first: min(userMovieWatches.watchedAt) })
    .from(userMovieWatches)
    .where(eq(userMovieWatches.userId, userId))
    .get()?.first;
  const episode = db
    .select({ first: min(userEpisodeWatches.watchedAt) })
    .from(userEpisodeWatches)
    .where(eq(userEpisodeWatches.userId, userId))
    .get()?.first;
  const times = [movie, episode]
    .filter((d): d is Date => d instanceof Date)
    .map((d) => d.getTime());
  return times.length > 0 ? new Date(Math.min(...times)) : null;
}

/** Calendar years (server local time) in which the user watched anything, newest first. */
export function getWatchYears(userId: string): number[] {
  const years = new Set<number>();
  const movieYear = localTime(userMovieWatches.watchedAt, "%Y");
  for (const r of db
    .selectDistinct({ year: movieYear })
    .from(userMovieWatches)
    .where(eq(userMovieWatches.userId, userId))
    .all()) {
    years.add(Number(r.year));
  }
  const episodeYear = localTime(userEpisodeWatches.watchedAt, "%Y");
  for (const r of db
    .selectDistinct({ year: episodeYear })
    .from(userEpisodeWatches)
    .where(eq(userEpisodeWatches.userId, userId))
    .all()) {
    years.add(Number(r.year));
  }
  return [...years].toSorted((a, b) => b - a);
}

/** Movie watches in `range` grouped by a strftime key (local time), e.g. "%Y-%m" or "%w". */
export function getMovieWatchesGroupedBy(userId: string, range: DateRange, format: string) {
  const key = localTime(userMovieWatches.watchedAt, format);
  return db
    .select({
      key,
      count: count(),
      minutes: sql<number>`coalesce(sum(${titles.runtimeMinutes}), 0)`,
    })
    .from(userMovieWatches)
    .innerJoin(titles, eq(userMovieWatches.titleId, titles.id))
    .where(and(eq(userMovieWatches.userId, userId), ...inRange(userMovieWatches.watchedAt, range)))
    .groupBy(key)
    .all();
}

/** Episode watches in `range` grouped by a strftime key (local time), e.g. "%Y-%m" or "%w". */
export function getEpisodeWatchesGroupedBy(userId: string, range: DateRange, format: string) {
  const key = localTime(userEpisodeWatches.watchedAt, format);
  return db
    .select({
      key,
      count: count(),
      minutes: sql<number>`coalesce(sum(${episodes.runtimeMinutes}), 0)`,
    })
    .from(userEpisodeWatches)
    .innerJoin(episodes, eq(userEpisodeWatches.episodeId, episodes.id))
    .where(
      and(eq(userEpisodeWatches.userId, userId), ...inRange(userEpisodeWatches.watchedAt, range)),
    )
    .groupBy(key)
    .all();
}

function rangeSql(column: SQLiteColumn, range: DateRange): SQL {
  const parts: SQL[] = [];
  if (range.from) parts.push(sql` and ${column} >= ${sql.param(range.from, column)}`);
  if (range.to) parts.push(sql` and ${column} < ${sql.param(range.to, column)}`);
  return sql.join(parts, sql``);
}

/** Ids of titles watched in `range`: movies, and shows with a watched episode. */
function watchedTitleIds(userId: string, range: DateRange): SQL {
  return sql`(
    select ${userMovieWatches.titleId} as titleId from ${userMovieWatches}
      where ${userMovieWatches.userId} = ${userId}${rangeSql(userMovieWatches.watchedAt, range)}
    union
    select ${seasons.titleId} from ${userEpisodeWatches}
      join ${episodes} on ${episodes.id} = ${userEpisodeWatches.episodeId}
      join ${seasons} on ${seasons.id} = ${episodes.seasonId}
      where ${userEpisodeWatches.userId} = ${userId}${rangeSql(userEpisodeWatches.watchedAt, range)}
  )`;
}

/** Genres of the titles watched in `range`. */
export function getTopWatchedGenres(userId: string, range: DateRange, limit: number) {
  const titleCount = countDistinct(titleGenres.titleId);
  return db
    .select({ name: genres.name, count: titleCount })
    .from(titleGenres)
    .innerJoin(genres, eq(titleGenres.genreId, genres.id))
    .where(sql`${titleGenres.titleId} in ${watchedTitleIds(userId, range)}`)
    .groupBy(genres.name)
    .orderBy(desc(titleCount), genres.name)
    .limit(limit)
    .all();
}

/** Only the main cast counts, so guest roles don't dominate the ranking. */
const MAIN_CAST_SIZE = 10;

/** Actors appearing (in the main cast) in the most titles watched in `range`. */
export function getTopWatchedActors(userId: string, range: DateRange, limit: number) {
  const titleCount = countDistinct(titleCast.titleId);
  return db
    .select({
      id: persons.id,
      name: persons.name,
      profilePath: persons.profilePath,
      profileThumbHash: persons.profileThumbHash,
      count: titleCount,
    })
    .from(titleCast)
    .innerJoin(persons, eq(titleCast.personId, persons.id))
    .where(
      and(
        eq(titleCast.department, "Acting"),
        lt(titleCast.displayOrder, MAIN_CAST_SIZE),
        sql`${titleCast.titleId} in ${watchedTitleIds(userId, range)}`,
      ),
    )
    .groupBy(persons.id)
    .orderBy(desc(titleCount), persons.name)
    .limit(limit)
    .all();
}

/** Shows with the most episodes watched in `range`. */
export function getTopWatchedSeries(userId: string, range: DateRange, limit: number) {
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
    .where(
      and(eq(userEpisodeWatches.userId, userId), ...inRange(userEpisodeWatches.watchedAt, range)),
    )
    .groupBy(titles.id)
    .orderBy(desc(episodeCount), titles.title)
    .limit(limit)
    .all();
}
