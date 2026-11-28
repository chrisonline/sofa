import { useLingui } from "@lingui/react/macro";

/** Translated label for a TMDB production status ("Released", "Returning Series", …). */
export function useTitleStatusLabel(): (status: string) => string {
  const { t } = useLingui();
  const labels: Record<string, string> = {
    Released: t`Released`,
    Rumored: t`Rumored`,
    Planned: t`Planned`,
    "In Production": t`In production`,
    "Post Production": t`Post-production`,
    Canceled: t`Canceled`,
    "Returning Series": t`Returning series`,
    Ended: t`Ended`,
    Pilot: t`Pilot`,
  };
  return (status) => labels[status] ?? status;
}
