CREATE TABLE IF NOT EXISTS `promotions` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`percentage` integer NOT NULL,
	`usage_limit` integer NOT NULL,
	`used_count` integer DEFAULT 0 NOT NULL,
	`expiry_date` text NOT NULL,
	`code` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS `promotions_code_unique` ON `promotions` (`code`);
