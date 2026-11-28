import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import { useState } from "react";

import { formatWatchTime } from "@/lib/duration";

interface Month {
  month: string;
  movies: number;
  episodes: number;
  minutes: number;
}

// Validated against the dark card surface (lightness band, CVD and contrast checks):
// the app's primary orange and watchlist blue, stepped into the chart lightness band.
const EPISODE_COLOR = "#d4862c";
const MOVIE_COLOR = "#01a2c5";
const CHART_HEIGHT = 160;

function monthLabel(month: string, locale: string, style: "short" | "long") {
  const [year, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    month: style,
    ...(style === "long" ? { year: "numeric" } : {}),
  }).format(new Date(year ?? 2000, (m ?? 1) - 1, 1));
}

/** Stacked bars of episode and movie watches per month, with a hover tooltip. */
export function MonthlyActivityChart({ months }: { months: Month[] }) {
  const { t, i18n } = useLingui();
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...months.map((m) => m.movies + m.episodes));
  const activeMonth = active == null ? null : months[active];
  const activeEpisodes = activeMonth?.episodes ?? 0;
  const activeMovies = activeMonth?.movies ?? 0;
  const activeSummary = activeMonth
    ? `${monthLabel(activeMonth.month, i18n.locale, "long")}: ${t`${plural(activeEpisodes, { one: "# episode", other: "# episodes" })}, ${plural(activeMovies, { one: "# movie", other: "# movies" })}`} · ${formatWatchTime(activeMonth.minutes)}`
    : null;

  return (
    <div className="bg-card/50 rounded-xl p-4 ring-1 ring-white/[0.06]">
      <div className="text-muted-foreground mb-4 flex items-center gap-4 text-xs">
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
        className="border-border/40 flex items-end gap-1.5 border-b sm:gap-2"
        style={{ height: CHART_HEIGHT }}
        onMouseLeave={() => setActive(null)}
        aria-hidden={true}
      >
        {months.map((m, i) => {
          const episodeHeight = (m.episodes / max) * CHART_HEIGHT;
          const movieHeight = (m.movies / max) * CHART_HEIGHT;
          return (
            <div
              key={m.month}
              className={`flex h-full flex-1 cursor-default flex-col justify-end gap-[2px] rounded-t-md transition-colors ${active === i ? "bg-white/[0.04]" : ""}`}
              onMouseEnter={() => setActive(i)}
            >
              {m.movies > 0 && (
                <div
                  className="rounded-t-[4px]"
                  style={{ height: movieHeight, background: MOVIE_COLOR }}
                />
              )}
              {m.episodes > 0 && (
                <div
                  className={m.movies > 0 ? "" : "rounded-t-[4px]"}
                  style={{ height: episodeHeight, background: EPISODE_COLOR }}
                />
              )}
            </div>
          );
        })}
      </div>
      <div
        className="text-muted-foreground mt-1.5 flex gap-1.5 text-[10px] sm:gap-2"
        aria-hidden={true}
      >
        {months.map((m) => (
          <span key={m.month} className="flex-1 truncate text-center">
            {monthLabel(m.month, i18n.locale, "short")}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>{t`Watches per month`}</caption>
        <thead>
          <tr>
            <th scope="col">{t`Month`}</th>
            <th scope="col">{t`Episodes`}</th>
            <th scope="col">{t`Movies`}</th>
            <th scope="col">{t`Watch time`}</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.month}>
              <th scope="row">{monthLabel(m.month, i18n.locale, "long")}</th>
              <td>{m.episodes}</td>
              <td>{m.movies}</td>
              <td>{formatWatchTime(m.minutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
