import { useLingui } from "@lingui/react/macro";
import { IconRefresh } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getErrorMessage } from "@/lib/error-messages";
import { orpc } from "@/lib/orpc/client";

export function RefreshTitleButton({ titleId }: { titleId: string }) {
  const { t } = useLingui();
  const queryClient = useQueryClient();

  const refreshMutation = useMutation(
    orpc.titles.refresh.mutationOptions({
      onSuccess: async () => {
        // Titles show up in many views (library, dashboard, lists), so refetch everything
        await queryClient.invalidateQueries();
        toast.success(t`Metadata refreshed`);
      },
      onError: (err) => {
        toast.error(getErrorMessage(err, t`Failed to refresh metadata`));
      },
    }),
  );
  const label = refreshMutation.isPending ? t`Refreshing metadata…` : t`Refresh metadata`;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            className="size-9 rounded-lg"
            disabled={refreshMutation.isPending}
            onClick={() => refreshMutation.mutate({ id: titleId })}
          />
        }
      >
        <IconRefresh
          aria-hidden={true}
          className={`size-4 ${refreshMutation.isPending ? "animate-spin" : ""}`}
        />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
