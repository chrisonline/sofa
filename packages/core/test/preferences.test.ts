import { beforeEach, describe, expect, test } from "vitest";

import { clearAllTables, insertUser } from "@sofa/test/db";

import {
  DEFAULT_SPOILER_PREFERENCES,
  getUserPreferences,
  updateUserPreferences,
} from "../src/preferences";

beforeEach(() => {
  clearAllTables();
  insertUser("user-1");
  insertUser("user-2");
});

describe("user preferences", () => {
  test("spoiler protection is off by default", () => {
    expect(getUserPreferences("user-1")).toEqual({ spoilers: DEFAULT_SPOILER_PREFERENCES });
    expect(DEFAULT_SPOILER_PREFERENCES.enabled).toBe(false);
  });

  test("partial updates keep the other fields", () => {
    updateUserPreferences("user-1", { spoilers: { enabled: true } });
    const result = updateUserPreferences("user-1", { spoilers: { hideTitles: true } });

    expect(result.spoilers).toEqual({
      enabled: true,
      blurImages: true,
      hideOverviews: true,
      hideTitles: true,
    });
  });

  test("preferences are per user", () => {
    updateUserPreferences("user-1", { spoilers: { enabled: true, blurImages: false } });

    expect(getUserPreferences("user-2").spoilers.enabled).toBe(false);
    expect(getUserPreferences("user-1").spoilers.blurImages).toBe(false);
  });

  test("an empty update changes nothing", () => {
    expect(updateUserPreferences("user-1", {})).toEqual({
      spoilers: DEFAULT_SPOILER_PREFERENCES,
    });
  });
});
