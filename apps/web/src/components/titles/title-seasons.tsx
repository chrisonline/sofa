import { Trans, useLingui } from "@lingui/react/macro";
import {
  IconCheck,
  IconChecks,
  IconChevronDown,
  IconChevronUp,
  IconDeviceTvOld,
  IconEye,
} from "@tabler/icons-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useSpoilerSettings } from "@/lib/spoilers";
import type { Season } from "@sofa/api/schemas";
import { formatShortDate } from "@sofa/i18n/format";

import { useTitleContext, useTitleUserInfo } from "./title-context";
import { useTitleActions } from "./use-title-actions";

export function SeasonsSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Skeleton className="size-5 rounded" />
        <Skeleton className="h-7 w-28" />
      </div>
      <div className="space-y-2">
        {["s1", "s2", "s3"].map((id) => (
          <div key={id} className="border-border/50 bg-card/50 overflow-hidden rounded-xl border">
            <div className="flex items-center justify-between p-4">
              <Skeleton className="h-4 w-24" />
              <div className="flex items-center gap-3">
                <Skeleton className="hidden h-2 w-24 rounded-full sm:block" />
                <Skeleton className="h-3 w-10" />
                <Skeleton className="size-4" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TitleSeasons({
  seasons: streamedSeasons,
}: {
  seasons?: Season[];
} = {}) {
  const { t } = useLingui();
  const { seasons, setSeasons, watchingEp } = useTitleContext();
  const { episodeWatches, userStatus } = useTitleUserInfo();

  // When seasons are streamed via Suspense, sync them into context
  useEffect(() => {
    if (streamedSeasons && streamedSeasons.length > 0) {
      setSeasons(streamedSeasons);
    }
  }, [streamedSeasons, setSeasons]);

  const watchedSet = useMemo(() => new Set(episodeWatches), [episodeWatches]);
  const { handleWatchEpisode, handleMarkSeason, handleUnmarkSeason, handleMarkAllWatched } =
    useTitleActions();
  const seasonProgress = useMemo(() => {
    const map = new Map<string, number>();
    for (const season of seasons) {
      let count = 0;
      for (const ep of season.episodes) {
        if (watchedSet.has(ep.id)) count++;
      }
      map.set(season.id, count);
    }
    return map;
  }, [seasons, watchedSet]);

  // Spoiler protection applies only once the user has started the show
  const spoilers = useSpoilerSettings();
  const protectUnwatched = spoilers.enabled && watchedSet.size > 0;
  const [revealedEpisodes, setRevealedEpisodes] = useState<ReadonlySet<string>>(new Set());
  const revealEpisode = (id: string) => setRevealedEpisodes((prev) => new Set(prev).add(id));

  const [openSeason, setOpenSeason] = useState<number | null>(null);
  const [markAllOpen, setMarkAllOpen] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <IconDeviceTvOld aria-hidden={true} className="text-primary size-5" />
          <h2 className="font-display text-2xl tracking-tight">
            <Trans>Episodes</Trans>
          </h2>
        </div>
        {userStatus !== "completed" && (
          <AlertDialog open={markAllOpen} onOpenChange={setMarkAllOpen}>
            <AlertDialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="xs"
                  className="text-muted-foreground tracking-wider uppercase"
                >
                  <IconChecks aria-hidden={true} className="size-3.5" />
                  <Trans>Mark All Watched</Trans>
                </Button>
              }
            />
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  <Trans>Mark all episodes as watched?</Trans>
                </AlertDialogTitle>
                <AlertDialogDescription>
                  <Trans>
                    This will mark every episode of this show as watched. You can undo this later by
                    unmarking individual seasons.
                  </Trans>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  <Trans>Cancel</Trans>
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    handleMarkAllWatched();
                    setMarkAllOpen(false);
                  }}
                >
                  <Trans>Mark All Watched</Trans>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      <div className="space-y-2">
        {seasons.map((season) => {
          const isOpen = openSeason === season.seasonNumber;
          const watchedCount = seasonProgress.get(season.id) ?? 0;
          const totalCount = season.episodes.length;
          const progressPercent = totalCount > 0 ? (watchedCount / totalCount) * 100 : 0;

          return (
            <div
              key={season.id}
              className="border-border/50 bg-card/50 overflow-hidden rounded-xl border"
            >
              <button
                type="button"
                onClick={() => setOpenSeason(isOpen ? null : season.seasonNumber)}
                className="group/season hover:bg-accent/50 flex w-full cursor-pointer items-center justify-between p-4 text-start transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="font-medium">
                    {season.name ?? `Season ${season.seasonNumber}`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {totalCount > 0 && (
                    <div className="hidden w-24 sm:block sm:group-hover/season:hidden">
                      <Progress value={progressPercent} />
                    </div>
                  )}
                  {totalCount > 0 && watchedCount < totalCount && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarkSeason(season);
                      }}
                      className="text-primary hover:bg-primary/10 hover:text-primary tracking-wider uppercase sm:hidden sm:w-24 sm:group-hover/season:block"
                    >
                      <IconChecks aria-hidden={true} className="size-3.5 sm:hidden" />
                      <span className="hidden sm:inline">
                        <Trans>Watch all</Trans>
                      </span>
                    </Button>
                  )}
                  {totalCount > 0 && watchedCount === totalCount && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUnmarkSeason(season);
                      }}
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive tracking-wider uppercase sm:hidden sm:w-24 sm:group-hover/season:block"
                    >
                      <IconChecks aria-hidden={true} className="size-3.5 sm:hidden" />
                      <span className="hidden sm:inline">
                        <Trans>Unwatch all</Trans>
                      </span>
                    </Button>
                  )}
                  {totalCount > 0 && (
                    <span className="text-muted-foreground font-mono text-xs tabular-nums">
                      {watchedCount}/{totalCount}
                    </span>
                  )}
                  {isOpen ? (
                    <IconChevronUp aria-hidden={true} className="text-muted-foreground size-4" />
                  ) : (
                    <IconChevronDown aria-hidden={true} className="text-muted-foreground size-4" />
                  )}
                </div>
              </button>

              <AnimatePresence>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{
                      type: "spring",
                      stiffness: 300,
                      damping: 30,
                    }}
                    className="border-border/50 overflow-hidden border-t"
                  >
                    {season.episodes.map((ep) => {
                      const isWatched = watchedSet.has(ep.id);
                      const { stillPath } = ep;
                      const epNum = ep.episodeNumber;
                      const isProtected =
                        protectUnwatched && !isWatched && !revealedEpisodes.has(ep.id);
                      const blurStill = isProtected && spoilers.blurImages && !!stillPath;
                      const hideOverview = isProtected && spoilers.hideOverviews && !!ep.overview;
                      const hideName = isProtected && spoilers.hideTitles;
                      const stillAlt = hideName ? "" : (ep.name ?? "");
                      const stillClass = `h-full w-full object-cover transition-[filter,transform] duration-300 ${blurStill ? "scale-110 blur-lg" : ""}`;
                      const revealLabel = t`Show episode ${epNum} details`;
                      const revealOverlay = blurStill && (
                        <button
                          type="button"
                          onClick={() => revealEpisode(ep.id)}
                          aria-label={revealLabel}
                          title={revealLabel}
                          className="absolute inset-0 flex items-center justify-center bg-black/20 text-white/80 transition-colors hover:bg-black/30 hover:text-white"
                        >
                          <IconEye aria-hidden={true} className="size-5" />
                        </button>
                      );
                      const episodeCode = `E${String(epNum).padStart(2, "0")}`;
                      const meta = [
                        ep.airDate ? formatShortDate(ep.airDate) : null,
                        ep.runtimeMinutes ? `${ep.runtimeMinutes} min` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ");
                      const watchLabel = isWatched
                        ? t`Unmark episode ${epNum}`
                        : t`Mark episode ${epNum} watched`;
                      return (
                        <div
                          key={ep.id}
                          className="border-border/30 flex flex-col gap-3 border-b p-3 last:border-b-0 sm:flex-row sm:items-start sm:gap-4 sm:p-4"
                        >
                          {/* Episode still */}
                          <div className="bg-muted relative aspect-video w-full shrink-0 overflow-hidden rounded-lg ring-1 ring-white/[0.06] sm:w-48 md:w-56">
                            {stillPath ? (
                              <img
                                src={stillPath}
                                alt={stillAlt}
                                width={448}
                                height={252}
                                loading="lazy"
                                decoding="async"
                                className={`${stillClass} ${isWatched ? "opacity-50" : ""}`}
                              />
                            ) : (
                              <div className="from-card via-secondary to-muted flex h-full items-center justify-center bg-gradient-to-br">
                                <IconDeviceTvOld
                                  aria-hidden={true}
                                  className="text-muted-foreground/30 size-7"
                                />
                              </div>
                            )}
                            <span className="absolute start-2 bottom-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[11px] text-white/90 backdrop-blur-sm">
                              {episodeCode}
                            </span>
                            {isWatched && (
                              <span className="bg-primary text-primary-foreground absolute end-2 top-2 flex size-6 items-center justify-center rounded-full shadow-md">
                                <IconCheck aria-hidden={true} className="size-3.5" />
                              </span>
                            )}
                            {revealOverlay}
                          </div>

                          {/* Episode info */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h3
                                  className={`text-base leading-snug font-medium ${isWatched ? "text-muted-foreground" : ""}`}
                                >
                                  {hideName ? (
                                    <button
                                      type="button"
                                      onClick={() => revealEpisode(ep.id)}
                                      title={revealLabel}
                                      className="text-muted-foreground italic hover:underline"
                                    >
                                      <Trans>Episode {epNum}</Trans>
                                    </button>
                                  ) : (
                                    (ep.name ?? <Trans>Untitled</Trans>)
                                  )}
                                </h3>
                                {meta && (
                                  <p className="text-muted-foreground mt-1 text-xs">{meta}</p>
                                )}
                              </div>
                              <Button
                                variant={isWatched ? "default" : "outline"}
                                size="lg"
                                aria-label={watchLabel}
                                title={watchLabel}
                                aria-pressed={isWatched}
                                onClick={() =>
                                  handleWatchEpisode(
                                    ep.id,
                                    season.seasonNumber,
                                    ep.episodeNumber,
                                    isWatched,
                                  )
                                }
                                disabled={watchingEp === ep.id}
                                className="shrink-0 rounded-full px-3"
                              >
                                <IconCheck aria-hidden={true} />
                                <Trans>Watched</Trans>
                              </Button>
                            </div>
                            {hideOverview ? (
                              <button
                                type="button"
                                onClick={() => revealEpisode(ep.id)}
                                className="text-muted-foreground/60 hover:text-muted-foreground mt-2 flex items-center gap-1.5 text-sm italic"
                              >
                                <IconEye aria-hidden={true} className="size-3.5" />
                                <Trans>Description hidden to avoid spoilers. Show</Trans>
                              </button>
                            ) : (
                              ep.overview && (
                                <p className="text-muted-foreground mt-2 line-clamp-3 text-sm leading-relaxed">
                                  {ep.overview}
                                </p>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
