import { formatNumber } from "@sofa/i18n/format";

/** Watch time as "45 Min." under an hour, otherwise whole hours ("18 Std."). */
export function formatWatchTime(minutes: number): string {
  if (minutes < 60) {
    return formatNumber(minutes, { style: "unit", unit: "minute", unitDisplay: "short" });
  }
  return formatNumber(Math.round(minutes / 60), {
    style: "unit",
    unit: "hour",
    unitDisplay: "short",
  });
}
