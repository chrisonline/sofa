import {
  getUserPreferencesRow,
  upsertUserPreferences,
  type UserPreferencesUpdate,
} from "@sofa/db/queries/user-preferences";

export interface SpoilerPreferences {
  /** Master switch: protect unwatched episodes of series the user has started. */
  enabled: boolean;
  blurImages: boolean;
  hideOverviews: boolean;
  hideTitles: boolean;
}

export interface UserPreferences {
  spoilers: SpoilerPreferences;
}

export const DEFAULT_SPOILER_PREFERENCES: SpoilerPreferences = {
  enabled: false,
  blurImages: true,
  hideOverviews: true,
  hideTitles: false,
};

export function getUserPreferences(userId: string): UserPreferences {
  const row = getUserPreferencesRow(userId);
  if (!row) return { spoilers: { ...DEFAULT_SPOILER_PREFERENCES } };
  return {
    spoilers: {
      enabled: row.spoilerProtection,
      blurImages: row.spoilerBlurImages,
      hideOverviews: row.spoilerHideOverviews,
      hideTitles: row.spoilerHideTitles,
    },
  };
}

/** Apply a partial update; omitted fields keep their current (or default) values. */
export function updateUserPreferences(
  userId: string,
  update: { spoilers?: Partial<SpoilerPreferences> },
): UserPreferences {
  const spoilers = update.spoilers ?? {};
  const values: UserPreferencesUpdate = {};
  if (spoilers.enabled !== undefined) values.spoilerProtection = spoilers.enabled;
  if (spoilers.blurImages !== undefined) values.spoilerBlurImages = spoilers.blurImages;
  if (spoilers.hideOverviews !== undefined) values.spoilerHideOverviews = spoilers.hideOverviews;
  if (spoilers.hideTitles !== undefined) values.spoilerHideTitles = spoilers.hideTitles;
  if (Object.keys(values).length > 0) upsertUserPreferences(userId, values);
  return getUserPreferences(userId);
}
