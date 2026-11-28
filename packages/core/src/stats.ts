import { localDateString } from "@sofa/config";
import {
  getEpisodeWatchesByEpisodeIds,
  getEpisodesBySeasonIds,
  getSeasonsByTitleIds,
} from "@sofa/db/queries/discovery";
import {
  getEpisodeWatchTotals,
  getLibraryTvTitles,
  getMonthlyEpisodeWatches,
  getMonthlyMovieWatches,
  getMovieWatchTotals,
  getRatingTotals,
  getTopWatchedGenres,
  getTopWatchedSeries,
} from "@sofa/db/queries/stats";

import { type DisplayStatus, getDisplayStatus, type StoredStatus } from "./display-status";

// ─── Series progress ────────────────────────────────────────────────

export interface EpisodeRef {
  id: string;
  seasonNumber: number;
  episodeNumber: number;
  name: string | null;
  airDate: string | null;
}

export interface SeriesProgress {
  id: string;
  title: string;
  posterPath: string | null;
  posterThumbHash: string | null;
  tmdbStatus: string | null;
  userStatus: DisplayStatus;
  /** Episodes that have aired so far (specials excluded). */
  airedEpisodes: number;
  /** Aired episodes the user has watched. */
  watchedEpisodes: number;
  /** All known episodes, including announced ones that haven't aired yet. */
  totalEpisodes: number;
  /** Runtime of the aired, unwatched episodes. */
  remainingMinutes: number;
  /** First aired episode the user hasn't watched. */
  nextEpisode: EpisodeRef | null;
  /** Next episode that hasn't aired yet. */
  nextAiring: EpisodeRef | null;
  lastWatchedAt: Date | null;
  addedAt: Date;
}

/** Progress of every TV show in the user's library. */
export function getSeriesProgress(userId: string, today = localDateString()): SeriesProgress[] {
  const shows = getLibraryTvTitles(userId);
  if (shows.length === 0) return [];

  const allSeasons = getSeasonsByTitleIds(shows.map((s) => s.id)).filter((s) => s.seasonNumber > 0);
  const allEpisodes = getEpisodesBySeasonIds(allSeasons.map((s) => s.id));
  const watches = getEpisodeWatchesByEpisodeIds(
    userId,
    allEpisodes.map((ep) => ep.id),
  );

  const lastWatchByEpisode = new Map<string, Date>();
  for (const w of watches) {
    const prev = lastWatchByEpisode.get(w.episodeId);
    if (!prev || w.watchedAt > prev) lastWatchByEpisode.set(w.episodeId, w.watchedAt);
  }
  const seasonsByTitle = Map.groupBy(allSeasons, (s) => s.titleId);
  const episodesBySeason = Map.groupBy(allEpisodes, (ep) => ep.seasonId);

  return shows.map((show) => {
    let airedEpisodes = 0;
    let watchedEpisodes = 0;
    let totalEpisodes = 0;
    let remainingMinutes = 0;
    let nextEpisode: EpisodeRef | null = null;
    let nextAiring: EpisodeRef | null = null;
    let lastWatchedAt: Date | null = null;

    const showSeasons = (seasonsByTitle.get(show.id) ?? []).toSorted(
      (a, b) => a.seasonNumber - b.seasonNumber,
    );
    for (const season of showSeasons) {
      const eps = (episodesBySeason.get(season.id) ?? []).toSorted(
        (a, b) => a.episodeNumber - b.episodeNumber,
      );
      for (const ep of eps) {
        totalEpisodes++;
        const ref: EpisodeRef = {
          id: ep.id,
          seasonNumber: season.seasonNumber,
          episodeNumber: ep.episodeNumber,
          name: ep.name,
          airDate: ep.airDate,
        };
        const watchedAt = lastWatchByEpisode.get(ep.id);
        if (watchedAt && (!lastWatchedAt || watchedAt > lastWatchedAt)) lastWatchedAt = watchedAt;

        const aired = ep.airDate != null && ep.airDate <= today;
        if (!aired) {
          if (!nextAiring && ep.airDate) nextAiring = ref;
          continue;
        }
        airedEpisodes++;
        if (watchedAt) {
          watchedEpisodes++;
        } else {
          remainingMinutes += ep.runtimeMinutes ?? 0;
          nextEpisode ??= ref;
        }
      }
    }

    return {
      id: show.id,
      title: show.title,
      posterPath: show.posterPath,
      posterThumbHash: show.posterThumbHash,
      tmdbStatus: show.tmdbStatus,
      userStatus: getDisplayStatus(show.userStatus as StoredStatus, "tv", show.tmdbStatus, {
        watched: watchedEpisodes,
        total: airedEpisodes,
      }),
      airedEpisodes,
      watchedEpisodes,
      totalEpisodes,
      remainingMinutes,
      nextEpisode,
      nextAiring,
      lastWatchedAt,
      addedAt: show.addedAt,
    };
  });
}

// ─── Statistics ─────────────────────────────────────────────────────

export interface MonthlyActivity {
  /** Calendar month, "YYYY-MM". */
  month: string;
  movies: number;
  episodes: number;
  minutes: number;
}

export interface UserStatistics {
  movies: { watched: number; watches: number; minutes: number };
  episodes: { watched: number; watches: number; minutes: number };
  series: { started: number; completed: number };
  ratings: { count: number; average: number | null };
  totalMinutes: number;
  monthly: MonthlyActivity[];
  topGenres: { name: string; count: number }[];
  topSeries: {
    id: string;
    title: string;
    posterPath: string | null;
    posterThumbHash: string | null;
    episodes: number;
    minutes: number;
  }[];
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** The last `count` calendar months (oldest first), ending with the month of `now`. */
export function lastMonths(count: number, now = new Date()): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    return monthKey(d);
  });
}

export function getUserStatistics(userId: string, now = new Date()): UserStatistics {
  const movies = getMovieWatchTotals(userId);
  const eps = getEpisodeWatchTotals(userId);
  const ratings = getRatingTotals(userId);

  const months = lastMonths(12, now);
  const since = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const monthly = new Map<string, MonthlyActivity>(
    months.map((month) => [month, { month, movies: 0, episodes: 0, minutes: 0 }]),
  );
  for (const row of getMonthlyMovieWatches(userId, since)) {
    const bucket = monthly.get(row.month);
    if (!bucket) continue;
    bucket.movies += row.count;
    bucket.minutes += row.minutes;
  }
  for (const row of getMonthlyEpisodeWatches(userId, since)) {
    const bucket = monthly.get(row.month);
    if (!bucket) continue;
    bucket.episodes += row.count;
    bucket.minutes += row.minutes;
  }

  const movieMinutes = movies?.minutes ?? 0;
  const episodeMinutes = eps?.minutes ?? 0;
  return {
    movies: { watched: movies?.titles ?? 0, watches: movies?.watches ?? 0, minutes: movieMinutes },
    episodes: { watched: eps?.episodes ?? 0, watches: eps?.watches ?? 0, minutes: episodeMinutes },
    // Same rule as the progress page: a show is completed once every aired episode is
    // watched and it has ended. The stored status usually stays "in_progress" for shows.
    series: {
      started: eps?.series ?? 0,
      completed: getSeriesProgress(userId, localDateString(now)).filter(
        (s) => s.userStatus === "completed",
      ).length,
    },
    ratings: {
      count: ratings?.count ?? 0,
      average: ratings?.average == null ? null : Math.round(ratings.average * 10) / 10,
    },
    totalMinutes: movieMinutes + episodeMinutes,
    monthly: [...monthly.values()],
    topGenres: getTopWatchedGenres(userId, 8),
    topSeries: getTopWatchedSeries(userId, 5),
  };
}
