CREATE TABLE `userPreferences` (
	`userId` text PRIMARY KEY,
	`spoilerProtection` integer DEFAULT false NOT NULL,
	`spoilerBlurImages` integer DEFAULT true NOT NULL,
	`spoilerHideOverviews` integer DEFAULT true NOT NULL,
	`spoilerHideTitles` integer DEFAULT false NOT NULL,
	`updatedAt` integer NOT NULL,
	CONSTRAINT `fk_userPreferences_userId_user_id_fk` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
