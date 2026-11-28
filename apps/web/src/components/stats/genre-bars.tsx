import { Trans } from "@lingui/react/macro";

export function GenreBars({ genres }: { genres: { name: string; count: number }[] }) {
  if (genres.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        <Trans>Watch something to see your favorite genres.</Trans>
      </p>
    );
  }
  const max = Math.max(...genres.map((g) => g.count));
  return (
    <ul className="space-y-2.5">
      {genres.map((genre) => (
        <li key={genre.name} className="text-sm">
          <div className="mb-1 flex justify-between gap-3">
            <span>{genre.name}</span>
            <span className="text-muted-foreground tabular-nums">{genre.count}</span>
          </div>
          <div className="bg-muted h-1.5 rounded-full">
            <div
              className="bg-primary h-full rounded-full"
              style={{ width: `${(genre.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
