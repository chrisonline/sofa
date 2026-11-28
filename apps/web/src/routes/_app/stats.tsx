import { plural } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import {
  IconChartBar,
  IconClock,
  IconDeviceTv,
  IconMovie,
  IconPlayerPlay,
  IconProgress,
  IconStar,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { RouteError } from "@/components/route-error";
import { GenreBars } from "@/components/stats/genre-bars";
import { MonthlyActivityChart } from "@/components/stats/monthly-activity-chart";
import { StatTile } from "@/components/stats/stat-tile";
import { TopSeriesList } from "@/components/stats/top-series-list";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatWatchTime } from "@/lib/duration";
import { orpc } from "@/lib/orpc/client";
import { formatNumber } from "@sofa/i18n/format";

export const Route = createFileRoute("/_app/stats")({
  staleTime: 30_000,
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(orpc.tracking.statistics.queryOptions());
  },
  head: () => ({ meta: [{ title: "Statistics — Sofa" }] }),
  pendingComponent: StatsSkeleton,
  errorComponent: RouteError,
  component: StatsPage,
});

function StatsSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  children,
}: {
  icon: typeof IconStar;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon aria-hidden={true} className="text-primary size-5" />
      <h2 className="font-display text-xl tracking-tight">{children}</h2>
    </div>
  );
}

function StatsPage() {
  const { t } = useLingui();
  const { data } = useQuery(orpc.tracking.statistics.queryOptions());
  if (!data) return null;

  const hours = formatNumber(Math.round(data.totalMinutes / 60));
  const days = Math.round((data.totalMinutes / 60 / 24) * 10) / 10;
  const movieWatches = data.movies.watches;
  const seriesStarted = data.series.started;
  const ratingCount = data.ratings.count;
  const movieTime = formatWatchTime(data.movies.minutes);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl tracking-tight">
            <IconChartBar aria-hidden={true} className="text-primary size-6" />
            <Trans>Statistics</Trans>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            <Trans>Everything you've watched, all time.</Trans>
          </p>
        </div>
        <Link
          to="/progress"
          className={buttonVariants({ variant: "outline", size: "lg", className: "shrink-0" })}
        >
          <IconProgress aria-hidden={true} />
          <Trans>Progress</Trans>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile
          icon={IconClock}
          label={t`Watch time`}
          value={t`${hours} h`}
          detail={plural(days, { one: "about # day", other: "about # days" })}
        />
        <StatTile
          icon={IconMovie}
          label={t`Movies`}
          value={formatNumber(data.movies.watched)}
          detail={t`${movieWatches} watches · ${movieTime}`}
        />
        <StatTile
          icon={IconPlayerPlay}
          label={t`Episodes`}
          value={formatNumber(data.episodes.watched)}
          detail={formatWatchTime(data.episodes.minutes)}
        />
        <StatTile
          icon={IconDeviceTv}
          label={t`Series completed`}
          value={formatNumber(data.series.completed)}
          detail={t`${seriesStarted} started`}
        />
        <StatTile
          icon={IconStar}
          label={t`Average rating`}
          value={data.ratings.average == null ? "–" : `${formatNumber(data.ratings.average)} ★`}
          detail={t`${ratingCount} ratings`}
        />
      </div>

      <section className="space-y-3">
        <SectionHeading icon={IconChartBar}>
          <Trans>Last 12 months</Trans>
        </SectionHeading>
        <MonthlyActivityChart months={data.monthly} />
      </section>

      <div className="grid gap-8 md:grid-cols-2">
        <section className="space-y-3">
          <SectionHeading icon={IconMovie}>
            <Trans>Top genres</Trans>
          </SectionHeading>
          <GenreBars genres={data.topGenres} />
        </section>
        <section className="space-y-3">
          <SectionHeading icon={IconDeviceTv}>
            <Trans>Most watched series</Trans>
          </SectionHeading>
          <TopSeriesList series={data.topSeries} />
        </section>
      </div>
    </div>
  );
}
