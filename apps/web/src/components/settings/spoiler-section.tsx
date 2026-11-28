import { Trans, useLingui } from "@lingui/react/macro";
import { IconEyeOff } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { orpc } from "@/lib/orpc/client";
import type { SpoilerSettings } from "@/lib/spoilers";

type SpoilerUpdate = Partial<SpoilerSettings>;

export function SpoilerSection() {
  const { t } = useLingui();
  const queryClient = useQueryClient();
  const queryKey = orpc.account.preferences.queryKey();
  const { data, isPending: isLoading } = useQuery(orpc.account.preferences.queryOptions());

  const mutation = useMutation(
    orpc.account.updatePreferences.mutationOptions({
      onMutate: async (input) => {
        await queryClient.cancelQueries({ queryKey });
        const previous = queryClient.getQueryData(queryKey);
        if (previous) {
          queryClient.setQueryData(queryKey, {
            ...previous,
            spoilers: { ...previous.spoilers, ...input.spoilers },
          });
        }
        return { previous };
      },
      onError: (_err, _input, context) => {
        if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
        toast.error(t`Failed to update spoiler protection`);
      },
      onSuccess: (result) => {
        queryClient.setQueryData(queryKey, result);
      },
    }),
  );

  if (isLoading || !data) {
    return (
      <Card>
        <CardContent>
          <Skeleton className="h-12 w-full" />
        </CardContent>
      </Card>
    );
  }

  const spoilers = data.spoilers;
  const update = (spoilerUpdate: SpoilerUpdate) => mutation.mutate({ spoilers: spoilerUpdate });

  const options: { key: keyof Omit<SpoilerSettings, "enabled">; label: string }[] = [
    { key: "blurImages", label: t`Blur episode images` },
    { key: "hideOverviews", label: t`Hide episode descriptions` },
    { key: "hideTitles", label: t`Hide episode titles` },
  ];

  return (
    <Card>
      <CardContent className={spoilers.enabled ? "pb-4" : ""}>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="bg-primary/10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
              <IconEyeOff aria-hidden={true} className="text-primary size-4" />
            </div>
            <div>
              <CardTitle>
                <Trans>Spoiler protection</Trans>
              </CardTitle>
              <CardDescription>
                <Trans>
                  Hide details of unwatched episodes in series you've started. Click an episode to
                  reveal it.
                </Trans>
              </CardDescription>
            </div>
          </div>
          <Switch
            checked={spoilers.enabled}
            onCheckedChange={(checked) => update({ enabled: checked })}
            aria-label={t`Toggle spoiler protection`}
          />
        </div>
      </CardContent>
      {spoilers.enabled && (
        <CardContent className="border-border/30 space-y-3 border-t pt-4">
          {options.map((option) => (
            <label
              key={option.key}
              className="flex cursor-pointer items-center justify-between gap-4 ps-11 text-sm"
            >
              <span>{option.label}</span>
              <Switch
                size="sm"
                checked={spoilers[option.key]}
                onCheckedChange={(checked) => update({ [option.key]: checked })}
              />
            </label>
          ))}
        </CardContent>
      )}
    </Card>
  );
}
