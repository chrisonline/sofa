import { Trans, useLingui } from "@lingui/react/macro";
import { IconInfoCircle } from "@tabler/icons-react";

import { useTitleStatusLabel } from "@/lib/title-status";
import type { ResolvedTitle } from "@sofa/api/schemas";
import { formatNumber } from "@sofa/i18n/format";

type TitleDetailsProps = {
  title: Pick<ResolvedTitle, "type" | "status" | "originalLanguage" | "budget" | "revenue">;
};

function languageName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** TMDB amounts are in US dollars; show them compactly ("165 Mio. $"). */
function formatUsd(amount: number): string {
  return formatNumber(amount, {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  });
}

export function TitleDetails({ title }: TitleDetailsProps) {
  const { t, i18n } = useLingui();
  const statusLabel = useTitleStatusLabel();

  const items: { label: string; value: string }[] = [];
  if (title.status) items.push({ label: t`Status`, value: statusLabel(title.status) });
  if (title.originalLanguage) {
    items.push({
      label: t`Original language`,
      value: languageName(title.originalLanguage, i18n.locale),
    });
  }
  if (title.type === "movie" && title.budget) {
    items.push({ label: t`Production budget`, value: formatUsd(title.budget) });
  }
  if (title.type === "movie" && title.revenue) {
    items.push({ label: t`Box office`, value: formatUsd(title.revenue) });
  }

  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <IconInfoCircle aria-hidden={true} className="text-primary size-5" />
        <h2 className="font-display text-xl tracking-tight">
          <Trans>Details</Trans>
        </h2>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="bg-card/50 rounded-xl px-4 py-3 ring-1 ring-white/[0.06]"
          >
            <dt className="text-muted-foreground text-[11px] font-medium tracking-wider uppercase">
              {item.label}
            </dt>
            <dd className="mt-1 truncate text-sm font-medium tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
