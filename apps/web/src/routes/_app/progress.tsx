import { Trans, useLingui } from "@lingui/react/macro";
import { IconChartBar, IconProgress } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { useMemo } from "react";
import { z } from "zod";

import { ProgressRow } from "@/components/progress/progress-row";
import { RouteError } from "@/components/route-error";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { orpc } from "@/lib/orpc/client";

const STATUS_FILTERS = ["watching", "caught_up", "in_watchlist", "completed", "all"] as const;
const SORTS = ["recent", "progress", "title"] as const;

const progressSearchSchema = z.object({
  status: z.enum(STATUS_FILTERS).optional().catch(undefined),
  sort: z.enum(SORTS).optional().catch(undefined),
});

export const Route = createFileRoute("/_app/progress")({
  validateSearch: zodValidator(progressSearchSchema),
  staleTime: 30_000,
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(orpc.library.progress.queryOptions());
  },
  head: () => ({ meta: [{ title: "Progress — Sofa" }] }),
  pendingComponent: ProgressSkeleton,
  errorComponent: RouteError,
  component: ProgressPage,
});

function ProgressSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-2 h-4 w-64" />
      </div>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-24 w-16 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-2 w-full rounded-full" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ProgressPage() {
  const { t } = useLingui();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const statusFilter = search.status ?? "watching";
  const sort = search.sort ?? "recent";

  const { data } = useQuery(orpc.library.progress.queryOptions());
  const allItems = useMemo(() => data?.items ?? [], [data]);

  const counts = useMemo(() => {
    const c: Record<(typeof STATUS_FILTERS)[number], number> = {
      watching: 0,
      caught_up: 0,
      in_watchlist: 0,
      completed: 0,
      all: allItems.length,
    };
    for (const item of allItems) c[item.userStatus]++;
    return c;
  }, [allItems]);

  const items = useMemo(() => {
    const filtered =
      statusFilter === "all" ? allItems : allItems.filter((i) => i.userStatus === statusFilter);
    const ratio = (i: (typeof allItems)[number]) =>
      i.airedEpisodes > 0 ? i.watchedEpisodes / i.airedEpisodes : 0;
    return filtered.toSorted((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "progress") return ratio(b) - ratio(a) || a.title.localeCompare(b.title);
      // Most recently watched first; shows never watched go last, newest additions first
      if (a.lastWatchedAt && b.lastWatchedAt) return b.lastWatchedAt.localeCompare(a.lastWatchedAt);
      if (a.lastWatchedAt || b.lastWatchedAt) return a.lastWatchedAt ? -1 : 1;
      return b.addedAt.localeCompare(a.addedAt);
    });
  }, [allItems, statusFilter, sort]);

  const statusLabels: Record<(typeof STATUS_FILTERS)[number], string> = {
    watching: t`Watching`,
    caught_up: t`Caught Up`,
    in_watchlist: t`Watchlist`,
    completed: t`Completed`,
    all: t`All`,
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl tracking-tight">
            <IconProgress aria-hidden={true} className="text-primary size-6" />
            <Trans>Progress</Trans>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            <Trans>How far you are in every series in your library.</Trans>
          </p>
        </div>
        <Link
          to="/stats"
          className={buttonVariants({ variant: "outline", size: "lg", className: "shrink-0" })}
        >
          <IconChartBar aria-hidden={true} />
          <Trans>Statistics</Trans>
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          value={[statusFilter]}
          onValueChange={(values) => {
            const next = values.find((v) => v !== statusFilter) as
              | (typeof STATUS_FILTERS)[number]
              | undefined;
            if (next) void navigate({ search: (prev) => ({ ...prev, status: next }) });
          }}
          variant="outline"
          size="sm"
          className="flex-wrap"
        >
          {STATUS_FILTERS.map((status) => (
            <ToggleGroupItem key={status} value={status}>
              {statusLabels[status]}
              <span className="text-muted-foreground ms-1 tabular-nums">{counts[status]}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup
          value={[sort]}
          onValueChange={(values) => {
            const next = values.find((v) => v !== sort) as (typeof SORTS)[number] | undefined;
            if (next) void navigate({ search: (prev) => ({ ...prev, sort: next }) });
          }}
          variant="outline"
          size="sm"
          aria-label={t`Sort`}
        >
          <ToggleGroupItem value="recent">{t`Last watched`}</ToggleGroupItem>
          <ToggleGroupItem value="progress">{t`Progress`}</ToggleGroupItem>
          <ToggleGroupItem value="title">{t`Title`}</ToggleGroupItem>
        </ToggleGroup>
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground py-16 text-center text-sm">
          {allItems.length === 0 ? (
            <Trans>Add a series to your library to track your progress here.</Trans>
          ) : (
            <Trans>No series with this status.</Trans>
          )}
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <ProgressRow key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
