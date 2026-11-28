import { plural } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import { IconCalendarEvent, IconDeviceTv, IconPlayerPlay } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import type { z } from "zod";

import { Progress } from "@/components/ui/progress";
import { formatWatchTime } from "@/lib/duration";
import { thumbHashToUrl } from "@/lib/thumbhash";
import type { SeriesProgressOutput } from "@sofa/api/schemas";
import { formatRelativeTime, formatShortDate } from "@sofa/i18n/format";

type ProgressItem = z.infer<typeof SeriesProgressOutput>["items"][number];

const statusColor: Record<ProgressItem["userStatus"], string> = {
  in_watchlist: "bg-status-watchlist",
  watching: "bg-status-watching",
  caught_up: "bg-status-completed",
  completed: "bg-status-completed",
};

function episodeCode(ep: { seasonNumber: number; episodeNumber: number }) {
  return `S${ep.seasonNumber} E${ep.episodeNumber}`;
}

export function ProgressRow({ item }: { item: ProgressItem }) {
  const { t } = useLingui();
  const percent =
    item.airedEpisodes > 0 ? Math.round((item.watchedEpisodes / item.airedEpisodes) * 100) : 0;
  const remaining = item.airedEpisodes - item.watchedEpisodes;
  const watched = item.watchedEpisodes;
  const aired = item.airedEpisodes;
  const lastWatched = item.lastWatchedAt ? formatRelativeTime(item.lastWatchedAt) : null;
  const timeLeft = formatWatchTime(item.remainingMinutes);
  const nextCode = item.nextEpisode ? episodeCode(item.nextEpisode) : null;
  const airingCode = item.nextAiring ? episodeCode(item.nextAiring) : null;
  const airingDate = item.nextAiring?.airDate ? formatShortDate(item.nextAiring.airDate) : null;

  const statusLabels: Record<ProgressItem["userStatus"], string> = {
    in_watchlist: t`Watchlist`,
    watching: t`Watching`,
    caught_up: t`Caught Up`,
    completed: t`Completed`,
  };

  return (
    <Link
      to="/titles/$id"
      params={{ id: item.id }}
      className="group bg-card/40 hover:bg-card/70 hover:ring-primary/25 flex gap-4 rounded-xl p-3 ring-1 ring-white/[0.06] transition-[background,box-shadow] duration-200"
    >
      <div className="bg-muted relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-lg sm:w-20">
        {item.posterPath ? (
          <img
            src={item.posterPath}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
            style={
              item.posterThumbHash
                ? { background: `url(${thumbHashToUrl(item.posterThumbHash)}) center/cover` }
                : undefined
            }
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <IconDeviceTv aria-hidden={true} className="text-muted-foreground/40 size-6" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{item.title}</p>
            <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <span
                className={`inline-block size-2 rounded-full ${statusColor[item.userStatus]}`}
              />
              {statusLabels[item.userStatus]}
              {lastWatched && (
                <>
                  <span aria-hidden={true}>·</span>
                  <Trans>watched {lastWatched}</Trans>
                </>
              )}
            </p>
          </div>
          <span className="text-primary shrink-0 text-sm font-medium tabular-nums">
            {percent} %
          </span>
        </div>

        <Progress value={percent} aria-label={t`${watched} of ${aired} episodes watched`} />

        <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span className="tabular-nums">
            {t`${watched} of ${plural(aired, { one: "# episode", other: "# episodes" })}`}
            {remaining > 0 && item.remainingMinutes > 0 && <> · {t`${timeLeft} left`}</>}
          </span>
          {nextCode && (
            <span className="text-foreground/80 inline-flex items-center gap-1">
              <IconPlayerPlay aria-hidden={true} className="text-primary size-3" />
              <Trans>Next: {nextCode}</Trans>
            </span>
          )}
          {airingCode && airingDate && (
            <span className="inline-flex items-center gap-1">
              <IconCalendarEvent aria-hidden={true} className="size-3" />
              <Trans>
                {airingCode} on {airingDate}
              </Trans>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
