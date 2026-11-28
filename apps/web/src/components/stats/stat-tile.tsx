import type { IconClock } from "@tabler/icons-react";

export function StatTile({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof IconClock;
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="bg-card/50 rounded-xl p-4 ring-1 ring-white/[0.06]">
      <p className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-medium tracking-wider uppercase">
        <Icon aria-hidden={true} className="size-3.5" />
        {label}
      </p>
      <p className="font-display mt-2 text-3xl tracking-tight tabular-nums">{value}</p>
      {detail && <p className="text-muted-foreground mt-1 truncate text-xs">{detail}</p>}
    </div>
  );
}
