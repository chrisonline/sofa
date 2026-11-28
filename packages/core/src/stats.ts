import { localDateString } from "@sofa/config";
import {
  getEpisodeWatchesByEpisodeIds,
  getEpisodesBySeasonIds,
  getSeasonsByTitleIds,
} from "@sofa/db/queries/discovery";
import {
  getEpisodeWatchesGroupedBy,
  getEpisodeWatchTotals,
  getFirstWatchDate,
  getLibraryTvTitles,
  getMovieWatchesGroupedBy,
  getMovieWatchTotals,
  getRatingTotals,
  getTopWatchedActors,
  getTopWatchedGenres,
  getTopWatchedSeries,
  getWatchYears,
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

export const STATS_PERIODS = [
  "all",
  "last12months",
  "thisYear",
  "thisMonth",
  "last30days",
  "year",
] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];
export type ActivityGranularity = "day" | "month" | "year";

const BUCKET_FORMATS: Record<ActivityGranularity, string> = {
  day: "%Y-%m-%d",
  month: "%Y-%m",
  year: "%Y",
};

export interface ActivityBucket {
  /** "YYYY-MM-DD", "YYYY-MM" or "YYYY", depending on the granularity. */
  bucket: string;
  movies: number;
  episodes: number;
  minutes: number;
}

export interface WeekdayActivity {
  /** ISO weekday: 1 = Monday … 7 = Sunday. */
  weekday: number;
  movies: number;
  episodes: number;
  minutes: number;
}

export interface UserStatistics {
  period: StatsPeriod;
  year: number | null;
  /** Range covered, ISO dates; `from` is null for all time. `to` is exclusive. */
  from: string | null;
  to: string;
  /** Years with any watches, newest first (for picking a year). */
  availableYears: number[];
  movies: { watched: number; watches: number; minutes: number };
  episodes: { watched: number; watches: number; minutes: number };
  series: { started: number; completed: number };
  ratings: { count: number; average: number | null };
  totalMinutes: number;
  granularity: ActivityGranularity;
  activity: ActivityBucket[];
  weekdays: WeekdayActivity[];
  topGenres: { name: string; count: number }[];
  topSeries: {
    id: string;
    title: string;
    posterPath: string | null;
    posterThumbHash: string | null;
    episodes: number;
    minutes: number;
  }[];
  topActors: {
    id: string;
    name: string;
    profilePath: string | null;
    profileThumbHash: string | null;
    count: number;
  }[];
}

const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

/** The last `count` calendar months (oldest first), ending with the month of `now`. */
export function lastMonths(count: number, now = new Date()): string[] {
  return Array.from({ length: count }, (_, i) =>
    monthKey(new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1)),
  );
}

/** Bucket keys covering [from, to) at the given granularity, oldest first. */
export function bucketKeys(granularity: ActivityGranularity, from: Date, to: Date): string[] {
  const keys: string[] = [];
  if (granularity === "day") {
    for (
      let d = new Date(from);
      d < to;
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
    ) {
      keys.push(dayKey(d));
    }
  } else if (granularity === "month") {
    for (
      let d = new Date(from.getFullYear(), from.getMonth(), 1);
      d < to;
      d = new Date(d.getFullYear(), d.getMonth() + 1, 1)
    ) {
      keys.push(monthKey(d));
    }
  } else {
    for (
      let y = from.getFullYear();
      y < to.getFullYear() || (y === to.getFullYear() && to > new Date(y, 0, 1));
      y++
    ) {
      keys.push(String(y));
    }
  }
  return keys;
}

export interface ResolvedPeriod {
  from: Date | null;
  to: Date;
  granularity: ActivityGranularity;
  /** Where the activity chart starts (for all time: the first watch). */
  chartFrom: Date;
}

/** Turn a period selection into a date range and chart granularity (server local time). */
export function resolvePeriod(
  period: StatsPeriod,
  year: number | null,
  now: Date,
  firstWatch: Date | null,
): ResolvedPeriod {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  switch (period) {
    case "last30days": {
      const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
      return { from, to: tomorrow, granularity: "day", chartFrom: from };
    }
    case "thisMonth": {
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      const to = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      return { from, to, granularity: "day", chartFrom: from };
    }
    case "thisYear": {
      const from = new Date(now.getFullYear(), 0, 1);
      return {
        from,
        to: new Date(now.getFullYear() + 1, 0, 1),
        granularity: "month",
        chartFrom: from,
      };
    }
    case "year": {
      const y = year ?? now.getFullYear();
      const from = new Date(y, 0, 1);
      return { from, to: new Date(y + 1, 0, 1), granularity: "month", chartFrom: from };
    }
    case "last12months": {
      const from = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      return {
        from,
        to: new Date(now.getFullYear(), now.getMonth() + 1, 1),
        granularity: "month",
        chartFrom: from,
      };
    }
    case "all": {
      const to = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      // Up to two years of history reads best by month; longer histories by year
      const twoYearsAgo = new Date(now.getFullYear(), now.getMonth() - 23, 1);
      const first = firstWatch ?? new Date(now.getFullYear(), now.getMonth(), 1);
      if (first >= twoYearsAgo) {
        const chartFrom =
          new Date(now.getFullYear(), now.getMonth() - 11, 1) < first
            ? new Date(now.getFullYear(), now.getMonth() - 11, 1)
            : new Date(first.getFullYear(), first.getMonth(), 1);
        return { from: null, to, granularity: "month", chartFrom };
      }
      return {
        from: null,
        to,
        granularity: "year",
        chartFrom: new Date(first.getFullYear(), 0, 1),
      };
    }
  }
}

/** SQLite %w (0 = Sunday) → ISO weekday (1 = Monday … 7 = Sunday). */
const isoWeekday = (sqliteWeekday: string) => ((Number(sqliteWeekday) + 6) % 7) + 1;

export function getUserStatistics(
  userId: string,
  options: { period?: StatsPeriod; year?: number | null; now?: Date } = {},
): UserStatistics {
  const now = options.now ?? new Date();
  const period = options.period ?? "all";
  const year = period === "year" ? (options.year ?? now.getFullYear()) : null;
  const resolved = resolvePeriod(period, year, now, getFirstWatchDate(userId));
  const range = { from: resolved.from, to: resolved.to };

  const movies = getMovieWatchTotals(userId, range);
  const eps = getEpisodeWatchTotals(userId, range);
  const ratings = getRatingTotals(userId, range);

  // Activity chart
  const format = BUCKET_FORMATS[resolved.granularity];
  const activity = new Map<string, ActivityBucket>(
    bucketKeys(resolved.granularity, resolved.chartFrom, resolved.to).map((bucket) => [
      bucket,
      { bucket, movies: 0, episodes: 0, minutes: 0 },
    ]),
  );
  for (const row of getMovieWatchesGroupedBy(userId, range, format)) {
    const b = activity.get(row.key);
    if (b) {
      b.movies += row.count;
      b.minutes += row.minutes;
    }
  }
  for (const row of getEpisodeWatchesGroupedBy(userId, range, format)) {
    const b = activity.get(row.key);
    if (b) {
      b.episodes += row.count;
      b.minutes += row.minutes;
    }
  }

  // Weekdays, Monday first
  const weekdays: WeekdayActivity[] = Array.from({ length: 7 }, (_, i) => ({
    weekday: i + 1,
    movies: 0,
    episodes: 0,
    minutes: 0,
  }));
  for (const row of getMovieWatchesGroupedBy(userId, range, "%w")) {
    const w = weekdays[isoWeekday(row.key) - 1]!;
    w.movies += row.count;
    w.minutes += row.minutes;
  }
  for (const row of getEpisodeWatchesGroupedBy(userId, range, "%w")) {
    const w = weekdays[isoWeekday(row.key) - 1]!;
    w.episodes += row.count;
    w.minutes += row.minutes;
  }

  // Same rule as the progress page: a show is completed once every aired episode is
  // watched and it has ended (the stored status usually stays "in_progress" for shows).
  // Within a period, count shows whose last watched episode falls into it.
  const completed = getSeriesProgress(userId, localDateString(now)).filter(
    (s) =>
      s.userStatus === "completed" &&
      (!range.from || (s.lastWatchedAt != null && s.lastWatchedAt >= range.from)) &&
      (s.lastWatchedAt == null || s.lastWatchedAt < range.to),
  ).length;

  const movieMinutes = movies?.minutes ?? 0;
  const episodeMinutes = eps?.minutes ?? 0;
  return {
    period,
    year,
    from: resolved.from ? dayKey(resolved.from) : null,
    to: dayKey(resolved.to),
    availableYears: getWatchYears(userId),
    movies: { watched: movies?.titles ?? 0, watches: movies?.watches ?? 0, minutes: movieMinutes },
    episodes: { watched: eps?.episodes ?? 0, watches: eps?.watches ?? 0, minutes: episodeMinutes },
    series: { started: eps?.series ?? 0, completed },
    ratings: {
      count: ratings?.count ?? 0,
      average: ratings?.average == null ? null : Math.round(ratings.average * 10) / 10,
    },
    totalMinutes: movieMinutes + episodeMinutes,
    granularity: resolved.granularity,
    activity: [...activity.values()],
    weekdays,
    topGenres: getTopWatchedGenres(userId, range, 8),
    topSeries: getTopWatchedSeries(userId, range, 5),
    topActors: getTopWatchedActors(userId, range, 6),
  };
}
