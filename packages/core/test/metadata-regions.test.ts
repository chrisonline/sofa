import { describe, expect, test } from "vitest";

import { resolveMetadataRegions } from "@sofa/config";

describe("resolveMetadataRegions", () => {
  test("defaults to the watch region, then US", () => {
    expect(resolveMetadataRegions("AT", undefined)).toEqual(["AT", "US"]);
  });

  test("uses the configured fallbacks instead of US", () => {
    expect(resolveMetadataRegions("AT", "de, gb")).toEqual(["AT", "DE", "GB"]);
  });

  test("drops duplicates and invalid codes", () => {
    expect(resolveMetadataRegions("US", "US,germany,,DE")).toEqual(["US", "DE"]);
  });

  test("an empty list means the watch region only", () => {
    expect(resolveMetadataRegions("AT", "")).toEqual(["AT"]);
  });
});
