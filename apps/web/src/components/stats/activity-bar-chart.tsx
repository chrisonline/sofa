import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import { useState } from "react";

import { formatWatchTime } from "@/lib/duration";

export interface ActivityBar {
  key: string;
  /** Short axis label; empty to leave the tick unlabeled. */
  label: string;
  /** Full label for the hover summary and the table view. */
  longLabel: string;
  movies: number;
  episodes: number;
  minutes: number;
}

// Validated against the dark card surface (lightness band, CVD and contrast checks):
// the app's primary orange and watchlist blue, stepped into the chart lightness band.
export const EPISODE_COLOR = "#d4862c";
export const MOVIE_COLOR = "#01a2c5";

/** Stacked bars of episode and movie watches, with a hover summary and a table view. */
export function ActivityBarChart({
  bars,
  caption,
  height = 160,
}: {
  bars: ActivityBar[];
  caption: string;
  height?: number;
}) {
  const { t } = useLingui();
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...bars.map((b) => b.movies + b.episodes));
  const activeBar = active == null ? null : bars[active];
  const activeEpisodes = activeBar?.episodes ?? 0;
  const activeMovies = activeBar?.movies ?? 0;
  const activeSummary = activeBar
    ? `${activeBar.longLabel}: ${t`${plural(activeEpisodes, { one: "# episode", other: "# episodes" })}, ${plural(activeMovies, { one: "# movie", other: "# movies" })}`} · ${formatWatchTime(activeBar.minutes)}`
    : null;
  const dense = bars.length > 16;

  return (
    <div className="bg-card/50 rounded-xl p-4 ring-1 ring-white/[0.06]">
      <div className="text-muted-foreground mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: EPISODE_COLOR }} />
          {t`Episodes`}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: MOVIE_COLOR }} />
          {t`Movies`}
        </span>
        <span className="ms-auto min-h-4 tabular-nums">{activeSummary}</span>
      </div>

      <div
        className={`border-border/40 flex items-end border-b ${dense ? "gap-[3px]" : "gap-1.5 sm:gap-2"}`}
        style={{ height }}
        onMouseLeave={() => setActive(null)}
        aria-hidden={true}
      >
        {bars.map((b, i) => (
          <div
            key={b.key}
            className={`flex h-full min-w-0 flex-1 cursor-default flex-col justify-end gap-[2px] rounded-t-md transition-colors ${active === i ? "bg-white/[0.05]" : ""}`}
            onMouseEnter={() => setActive(i)}
          >
            {b.movies > 0 && (
              <div
                className="rounded-t-[4px]"
                style={{ height: (b.movies / max) * height, background: MOVIE_COLOR }}
              />
            )}
            {b.episodes > 0 && (
              <div
                className={b.movies > 0 ? "" : "rounded-t-[4px]"}
                style={{ height: (b.episodes / max) * height, background: EPISODE_COLOR }}
              />
            )}
          </div>
        ))}
      </div>
      <div
        className={`text-muted-foreground mt-1.5 flex text-[10px] ${dense ? "gap-[3px]" : "gap-1.5 sm:gap-2"}`}
        aria-hidden={true}
      >
        {bars.map((b) => (
          <span
            key={b.key}
            className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap"
          >
            {b.label}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t`Period`}</th>
            <th scope="col">{t`Episodes`}</th>
            <th scope="col">{t`Movies`}</th>
            <th scope="col">{t`Watch time`}</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((b) => (
            <tr key={b.key}>
              <th scope="row">{b.longLabel}</th>
              <td>{b.episodes}</td>
              <td>{b.movies}</td>
              <td>{formatWatchTime(b.minutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
