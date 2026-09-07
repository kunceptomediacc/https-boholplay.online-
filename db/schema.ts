import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const venues = sqliteTable('venues', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  area: text('area').notNull(),
  priceCentavos: integer('price_centavos').notNull(),
  opensAt: text('opens_at').notNull(),
  closesAt: text('closes_at').notNull(),
  courtCount: integer('court_count').notNull().default(1),
});

export const bookings = sqliteTable('bookings', {
  id: text('id').primaryKey(),
  venueId: text('venue_id').notNull(),
  playerId: text('player_id').notNull(),
  playerEmail: text('player_email').notNull(),
  bookingDate: text('booking_date').notNull(),
  startTime: text('start_time').notNull(),
  durationHours: integer('duration_hours').notNull().default(1),
  totalCentavos: integer('total_centavos').notNull().default(25000),
  courtNumber: integer('court_number'),
  promotionId: text('promotion_id'),
  promotionCode: text('promotion_code'),
  discountCentavos: integer('discount_centavos').notNull().default(0),
  status: text('status').notNull().default('pending'),
  paymentMethod: text('payment_method').notNull().default('pay_at_court'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const trainers = sqliteTable('trainers', {
  id: text('id').primaryKey(),
  venueId: text('venue_id').notNull(),
  name: text('name').notNull(),
  mobile: text('mobile').notNull(),
  availableDates: text('available_dates').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  createdAt: text('created_at').notNull(),
});

export const promotions = sqliteTable('promotions', {
  id: text('id').primaryKey(),
  venueId: text('venue_id').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  percentage: integer('percentage').notNull(),
  usageLimit: integer('usage_limit').notNull(),
  usedCount: integer('used_count').notNull().default(0),
  expiryDate: text('expiry_date').notNull(),
  code: text('code').notNull().unique(),
  oncePerCustomer: integer('once_per_customer').notNull().default(0),
  onlineOnly: integer('online_only').notNull().default(0),
  audience: text('audience').notNull().default('all_users'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});
