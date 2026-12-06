PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_scores` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer,
	`player_name` text NOT NULL,
	`game_id` text NOT NULL,
	`score` integer NOT NULL,
	`points_earned` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT '2026-11-04T08:39:36.070Z' NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_scores`("id", "user_id", "player_name", "game_id", "score", "points_earned", "created_at") SELECT "id", "user_id", "player_name", "game_id", "score", "points_earned", "created_at" FROM `scores`;--> statement-breakpoint
DROP TABLE `scores`;--> statement-breakpoint
ALTER TABLE `__new_scores` RENAME TO `scores`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
ALTER TABLE `users` ADD `discord_avatar` text;--> statement-breakpoint
ALTER TABLE `users` ADD `is_guest` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `created_at` text DEFAULT '2026-11-04T08:39:36.069Z' NOT NULL;