import { uuid } from 'drizzle-orm/pg-core';
import {
  pgTable,
  varchar,
  text,
  integer,
  boolean,
  numeric,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';

export const staffRoles = pgEnum('role', ['manager', 'waiter', 'chef']);

export type StaffRole = (typeof staffRoles.enumValues)[number];

// ── Staff ──────────────────────────────────────────
export const staff = pgTable('staff', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 150 }).notNull().unique(),
  password: text('password').notNull(),
  // role: varchar('role', { length: 50 }).notNull(), // manager | waiter | chef
  role: staffRoles('role').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// ── Customers ──────────────────────────────────────
export const customers = pgTable('customers', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 150 }).notNull().unique(),
  password: text('password').notNull(),
  phone: varchar('phone', { length: 20 }),
  createdAt: timestamp('created_at').defaultNow(),
});

// ── Categories ─────────────────────────────────────
export const categories = pgTable('categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull().unique(),
});

// ── Menu Items ─────────────────────────────────────
export const menuItems = pgTable('menu_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id),
  name: varchar('name', { length: 150 }).notNull(),
  description: text('description'),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  isAvailable: boolean('is_available').default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const tableStatus = pgEnum('status', [
  'available',
  'occupied',
  'reserved',
]);

export type TableStatus = (typeof tableStatus.enumValues)[number];

// ── Tables ─────────────────────────────────────────
export const tables = pgTable('tables', {
  id: uuid('id').primaryKey().defaultRandom(),
  number: integer('number').notNull().unique(),
  capacity: integer('capacity').notNull(),
  status: tableStatus('status').default('available'),
});

export const reservationStatus = pgEnum('reservation_status', [
  'pending',
  'confirmed',
  'cancelled',
]);

export type ReservationStatus = (typeof reservationStatus.enumValues)[number];

// ── Reservations ───────────────────────────────────
export const reservations = pgTable('reservations', {
  id: uuid('id').primaryKey().defaultRandom(),
  customerId: uuid('customer_id')
    .notNull()
    .references(() => customers.id),
  tableId: uuid('table_id')
    .notNull()
    .references(() => tables.id),
  reservedAt: timestamp('reserved_at').notNull(),
  guestsCount: integer('guests_count').notNull(),
  status: reservationStatus('status').default('pending'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const statusEnum = pgEnum('order_status', [
  'pending',
  'preparing',
  'served',
  'paid',
  'cancelled',
]);

export type OrderStatus = (typeof statusEnum.enumValues)[number];

// ── Orders ─────────────────────────────────────────
export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  customerId: uuid('customer_id').references(() => customers.id),
  tableId: uuid('table_id').references(() => tables.id),
  staffId: uuid('staff_id').references(() => staff.id),
  status: statusEnum('status').default('pending'),
  total: numeric('total', { precision: 10, scale: 2 }).default('0'),
  createdAt: timestamp('created_at').defaultNow(),
});

// ── Order Items ────────────────────────────────────
export const orderItems = pgTable('order_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id),
  menuItemId: uuid('menu_item_id')
    .notNull()
    .references(() => menuItems.id),
  quantity: integer('quantity').notNull().default(1),
  unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
  subtotal: numeric('subtotal', { precision: 10, scale: 2 }).notNull(),
});
