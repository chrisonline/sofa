import { plural } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import { IconUser } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";

interface TopActor {
  id: string;
  name: string;
  profilePath: string | null;
  count: number;
}

export function TopActorsList({ actors }: { actors: TopActor[] }) {
  const { t } = useLingui();
  if (actors.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        <Trans>Watch something to see the actors you see most.</Trans>
      </p>
    );
  }
  return (
    <ol className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {actors.map((actor) => {
        const count = actor.count;
        return (
          <li key={actor.id}>
            <Link
              to="/people/$id"
              params={{ id: actor.id }}
              className="group flex flex-col items-center gap-2 text-center"
            >
              <div className="bg-muted ring-primary/0 group-hover:ring-primary/40 aspect-square w-full max-w-24 overflow-hidden rounded-full ring-2 transition-[box-shadow]">
                {actor.profilePath ? (
                  <img
                    src={actor.profilePath}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center">
                    <IconUser aria-hidden={true} className="text-muted-foreground/40 size-8" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{actor.name}</p>
                <p className="text-muted-foreground text-xs">
                  {t`in ${plural(count, { one: "# title", other: "# titles" })}`}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
