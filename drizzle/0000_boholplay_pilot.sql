CREATE TABLE `venues` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`area` text NOT NULL,
	`price_centavos` integer NOT NULL,
	`opens_at` text NOT NULL,
	`closes_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`player_id` text NOT NULL,
	`player_email` text NOT NULL,
	`booking_date` text NOT NULL,
	`start_time` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`payment_method` text DEFAULT 'pay_at_court' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_bookings_venue_slot` ON `bookings` (`venue_id`,`booking_date`,`start_time`);
