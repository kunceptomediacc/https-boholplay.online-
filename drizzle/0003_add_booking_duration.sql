ALTER TABLE `bookings` ADD `duration_hours` integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE `bookings` ADD `total_centavos` integer DEFAULT 25000 NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS `idx_bookings_confirmed_court_slot`;
--> statement-breakpoint
CREATE INDEX `idx_bookings_confirmed_schedule` ON `bookings` (`venue_id`,`booking_date`,`court_number`,`start_time`) WHERE `status` = 'confirmed' AND `court_number` IS NOT NULL;
