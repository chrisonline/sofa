import { plural } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import {
  IconCalendarWeek,
  IconChartBar,
  IconClock,
  IconDeviceTv,
  IconMovie,
  IconPlayerPlay,
  IconProgress,
  IconStar,
  IconUsers,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";

import { RouteError } from "@/components/route-error";
import { type ActivityBar, ActivityBarChart } from "@/components/stats/activity-bar-chart";
import { GenreBars } from "@/components/stats/genre-bars";
import { StatTile } from "@/components/stats/stat-tile";
import { TopActorsList } from "@/components/stats/top-actors-list";
import { TopSeriesList } from "@/components/stats/top-series-list";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatWatchTime } from "@/lib/duration";
import { orpc } from "@/lib/orpc/client";
import { formatNumber } from "@sofa/i18n/format";

const PERIODS = ["all", "last12months", "thisYear", "thisMonth", "last30days"] as const;

const statsSearchSchema = z.object({
  period: z
    .enum([...PERIODS, "year"])
    .optional()
    .catch(undefined),
  year: z.coerce.number().int().optional().catch(undefined),
});

type StatsSearch = z.infer<typeof statsSearchSchema>;

function statisticsInput(search: StatsSearch) {
  const period = search.period ?? "all";
  return period === "year" && search.year ? { period, year: search.year } : { period };
}

export const Route = createFileRoute("/_app/stats")({
  validateSearch: zodValidator(statsSearchSchema),
  loaderDeps: ({ search }) => ({ period: search.period, year: search.year }),
  staleTime: 30_000,
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(
      orpc.tracking.statistics.queryOptions({ input: statisticsInput(deps) }),
    );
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
      <Skeleton className="h-8 w-full max-w-lg" />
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

function bucketDate(bucket: string): Date {
  const [y, m, d] = bucket.split("-").map(Number);
  return new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1);
}

/** Axis and hover labels for activity buckets of the given granularity. */
function activityBars(
  activity: { bucket: string; movies: number; episodes: number; minutes: number }[],
  granularity: "day" | "month" | "year",
  locale: string,
): ActivityBar[] {
  const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options);
  const crossesYears =
    granularity === "month" && new Set(activity.map((a) => a.bucket.slice(0, 4))).size > 1;
  return activity.map((a, i) => {
    const date = bucketDate(a.bucket);
    let label: string;
    let longLabel: string;
    if (granularity === "day") {
      const day = date.getDate();
      label = i === 0 || day === 1 || day % 5 === 0 ? String(day) : "";
      longLabel = fmt({ weekday: "short", day: "numeric", month: "long" }).format(date);
    } else if (granularity === "month") {
      const month = fmt({ month: "short" }).format(date);
      // Mark where a new year starts when the chart spans several years
      label =
        crossesYears && (i === 0 || date.getMonth() === 0)
          ? `${month} ${String(date.getFullYear()).slice(2)}`
          : month;
      if (activity.length > 16 && i % 2 === 1 && label === month) label = "";
      longLabel = fmt({ month: "long", year: "numeric" }).format(date);
    } else {
      label = a.bucket;
      longLabel = a.bucket;
    }
    return { key: a.bucket, label, longLabel, ...a };
  });
}

function weekdayBars(
  weekdays: { weekday: number; movies: number; episodes: number; minutes: number }[],
  locale: string,
): ActivityBar[] {
  // 2024-01-01 was a Monday, so January `weekday` 2024 has the right weekday name
  const nameOf = (weekday: number, style: "short" | "long") =>
    new Intl.DateTimeFormat(locale, { weekday: style }).format(new Date(2024, 0, weekday));
  return weekdays.map((w) => ({
    key: String(w.weekday),
    label: nameOf(w.weekday, "short"),
    longLabel: nameOf(w.weekday, "long"),
    ...w,
  }));
}

function StatsPage() {
  const { t, i18n } = useLingui();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data } = useQuery(
    orpc.tracking.statistics.queryOptions({ input: statisticsInput(search) }),
  );
  if (!data) return null;

  const selected = data.period === "year" ? `year:${data.year}` : data.period;
  const select = (value: string) => {
    if (value.startsWith("year:")) {
      void navigate({ search: { period: "year", year: Number(value.slice(5)) } });
    } else {
      void navigate({ search: { period: value as (typeof PERIODS)[number] } });
    }
  };
  const periodLabels: Record<(typeof PERIODS)[number], string> = {
    all: t`All time`,
    last12months: t`Last 12 months`,
    thisYear: t`This year`,
    thisMonth: t`This month`,
    last30days: t`Last 30 days`,
  };

  const hours = formatNumber(Math.round(data.totalMinutes / 60));
  const days = Math.round((data.totalMinutes / 60 / 24) * 10) / 10;
  const movieWatches = data.movies.watches;
  const movieTime = formatWatchTime(data.movies.minutes);
  const seriesStarted = data.series.started;
  const ratingCount = data.ratings.count;

  const weekdays = weekdayBars(data.weekdays, i18n.locale);
  const busiest = weekdays.reduce<ActivityBar | null>((best, w) => {
    const total = w.movies + w.episodes;
    return total > 0 && (!best || total > best.movies + best.episodes) ? w : best;
  }, null);
  const busiestDay = busiest?.longLabel ?? "";

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display flex items-center gap-2 text-2xl tracking-tight">
              <IconChartBar aria-hidden={true} className="text-primary size-6" />
              <Trans>Statistics</Trans>
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              <Trans>What you've watched and when.</Trans>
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

        <ToggleGroup
          value={[selected]}
          onValueChange={(values) => {
            const next = values.find((v) => v !== selected);
            if (next) select(next);
          }}
          variant="outline"
          size="sm"
          className="flex-wrap"
          aria-label={t`Time frame`}
        >
          {PERIODS.map((p) => (
            <ToggleGroupItem key={p} value={p}>
              {periodLabels[p]}
            </ToggleGroupItem>
          ))}
          {data.availableYears.map((y) => (
            <ToggleGroupItem key={y} value={`year:${y}`}>
              {y}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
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
        <StatTile
          icon={IconCalendarWeek}
          label={t`Most active day`}
          value={busiest ? busiest.label : "–"}
          detail={busiest ? busiestDay : undefined}
        />
      </div>

      <section className="space-y-3">
        <SectionHeading icon={IconChartBar}>
          <Trans>Activity</Trans>
        </SectionHeading>
        <ActivityBarChart
          bars={activityBars(data.activity, data.granularity, i18n.locale)}
          caption={t`Watches over time`}
        />
      </section>

      <section className="space-y-3">
        <SectionHeading icon={IconCalendarWeek}>
          <Trans>By weekday</Trans>
        </SectionHeading>
        {busiest && (
          <p className="text-muted-foreground -mt-1 text-sm">
            <Trans>You watch the most on {busiestDay}.</Trans>
          </p>
        )}
        <ActivityBarChart bars={weekdays} caption={t`Watches per weekday`} height={120} />
      </section>

      <section className="space-y-3">
        <SectionHeading icon={IconUsers}>
          <Trans>Most watched actors</Trans>
        </SectionHeading>
        <TopActorsList actors={data.topActors} />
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
