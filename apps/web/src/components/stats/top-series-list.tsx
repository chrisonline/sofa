import { plural } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import { IconDeviceTv } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";

import { formatWatchTime } from "@/lib/duration";

interface TopSeries {
  id: string;
  title: string;
  posterPath: string | null;
  episodes: number;
  minutes: number;
}

export function TopSeriesList({ series }: { series: TopSeries[] }) {
  const { t } = useLingui();
  if (series.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        <Trans>Watch some episodes to see your top series.</Trans>
      </p>
    );
  }
  return (
    <ol className="space-y-2">
      {series.map((s, i) => {
        const episodes = s.episodes;
        const time = formatWatchTime(s.minutes);
        return (
          <li key={s.id}>
            <Link
              to="/titles/$id"
              params={{ id: s.id }}
              className="hover:bg-card/60 flex items-center gap-3 rounded-lg p-1.5 transition-colors"
            >
              <span className="text-muted-foreground w-4 text-end font-mono text-xs">{i + 1}</span>
              <div className="bg-muted aspect-[2/3] w-9 shrink-0 overflow-hidden rounded-md">
                {s.posterPath ? (
                  <img
                    src={s.posterPath}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : (
                  <IconDeviceTv
                    aria-hidden={true}
                    className="text-muted-foreground/40 m-auto size-4"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{s.title}</p>
                <p className="text-muted-foreground text-xs">
                  {t`${plural(episodes, { one: "# episode", other: "# episodes" })} · ${time}`}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
