DROP INDEX IF EXISTS `idx_bookings_confirmed_schedule`;
--> statement-breakpoint
CREATE INDEX `idx_bookings_active_schedule` ON `bookings` (`venue_id`,`booking_date`,`court_number`,`start_time`) WHERE `status` IN ('confirmed','checked_in') AND `court_number` IS NOT NULL;
