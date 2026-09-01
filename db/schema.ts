import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const venues = sqliteTable('venues', {
  id: text('id').primaryKey(), name: text('name').notNull(), area: text('area').notNull(),
  priceCentavos: integer('price_centavos').notNull(), opensAt: text('opens_at').notNull(), closesAt: text('closes_at').notNull(),
  courtCount: integer('court_count').notNull().default(1),
});

export const bookings = sqliteTable('bookings', {
  id: text('id').primaryKey(), venueId: text('venue_id').notNull(), playerId: text('player_id').notNull(),
  playerEmail: text('player_email').notNull(), bookingDate: text('booking_date').notNull(), startTime: text('start_time').notNull(),
  durationHours: integer('duration_hours').notNull().default(1),
  totalCentavos: integer('total_centavos').notNull().default(25000),
  courtNumber: integer('court_number'),
  status: text('status').notNull().default('pending'), paymentMethod: text('payment_method').notNull().default('pay_at_court'),
  createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(),
});
