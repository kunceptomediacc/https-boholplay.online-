DROP INDEX IF EXISTS `idx_bookings_venue_slot`;
--> statement-breakpoint
ALTER TABLE `bookings` ADD `court_number` integer;
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_bookings_confirmed_court_slot` ON `bookings` (`venue_id`,`booking_date`,`start_time`,`court_number`) WHERE `status` = 'confirmed' AND `court_number` IS NOT NULL;
