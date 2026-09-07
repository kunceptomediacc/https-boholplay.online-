ALTER TABLE `bookings` ADD `promotion_id` text;
ALTER TABLE `bookings` ADD `promotion_code` text;
ALTER TABLE `bookings` ADD `discount_centavos` integer DEFAULT 0 NOT NULL;
