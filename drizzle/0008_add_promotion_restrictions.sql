ALTER TABLE `promotions` ADD `once_per_customer` integer DEFAULT 0 NOT NULL;
ALTER TABLE `promotions` ADD `online_only` integer DEFAULT 0 NOT NULL;
ALTER TABLE `promotions` ADD `audience` text DEFAULT 'all_users' NOT NULL;
