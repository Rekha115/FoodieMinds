import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  const dbDir = path.dirname(env.sqliteDbPath);
  fs.mkdirSync(dbDir, { recursive: true });

  const db = new DatabaseSync(env.sqliteDbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  initializeSchema(db);
  seedDemoData(db);

  dbInstance = db;
  return db;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS vendors (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      cuisine TEXT NOT NULL,
      price_range TEXT NOT NULL,
      min_price INTEGER NOT NULL,
      max_price INTEGER NOT NULL,
      prep_time_range TEXT NOT NULL,
      min_prep_minutes INTEGER NOT NULL,
      max_prep_minutes INTEGER NOT NULL,
      is_veg INTEGER NOT NULL DEFAULT 1,
      is_available INTEGER NOT NULL DEFAULT 1,
      rating REAL,
      pickup_location TEXT NOT NULL,
      image_key TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY,
      vendor_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      prep_minutes INTEGER NOT NULL,
      is_veg INTEGER NOT NULL DEFAULT 1,
      is_available INTEGER NOT NULL DEFAULT 1,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      image_key TEXT NOT NULL,
      FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cart_sessions (
      session_id TEXT PRIMARY KEY,
      pickup_point TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      session_id TEXT NOT NULL,
      item_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      PRIMARY KEY (session_id, item_id),
      FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS pickup_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      is_configured INTEGER NOT NULL DEFAULT 0,
      college_name TEXT NOT NULL DEFAULT '',
      campus_name TEXT NOT NULL DEFAULT '',
      pickup_location TEXT NOT NULL DEFAULT '',
      landmark TEXT NOT NULL DEFAULT '',
      pickup_points_json TEXT NOT NULL,
      active_default_point TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS demo_orders (
      order_id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      pickup_token TEXT NOT NULL,
      vendor_id INTEGER NOT NULL,
      vendor_name TEXT NOT NULL,
      items_json TEXT NOT NULL,
      items_summary TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      packaging_fee INTEGER NOT NULL,
      total_amount INTEGER NOT NULL,
      college_name TEXT NOT NULL DEFAULT '',
      campus_name TEXT NOT NULL,
      pickup_point TEXT NOT NULL,
      landmark TEXT NOT NULL DEFAULT '',
      estimated_prep_minutes INTEGER NOT NULL,
      stage INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mcp_oauth_clients (
      oauth_base_url TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      client_secret TEXT,
      redirect_uri TEXT NOT NULL,
      registration_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mcp_oauth_pending (
      state TEXT PRIMARY KEY,
      code_verifier TEXT NOT NULL,
      redirect_uri TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mcp_tokens (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      access_token TEXT NOT NULL,
      refresh_token TEXT,
      token_type TEXT NOT NULL DEFAULT 'Bearer',
      scope TEXT,
      expires_at TEXT,
      updated_at TEXT NOT NULL
    );
  `);
}

function seedDemoData(db: DatabaseSync): void {
  const vendorCountRow = db.prepare('SELECT COUNT(*) as count FROM vendors').get() as { count: number };
  if (vendorCountRow.count === 0) {
    const insertVendor = db.prepare(`
      INSERT INTO vendors (
        id, name, cuisine, price_range, min_price, max_price,
        prep_time_range, min_prep_minutes, max_prep_minutes,
        is_veg, is_available, rating, pickup_location, image_key
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const vendors = [
      [0, 'Sharma Dhaba', 'North Indian', '₹60–₹120', 60, 120, '10–18 min', 10, 18, 1, 1, null, 'College Main Gate', 'v0'],
      [1, 'Gate Snacks Corner', 'Snacks & Sandwiches', '₹30–₹70', 30, 70, '6–10 min', 6, 10, 1, 1, null, 'College Main Gate', 'v1'],
      [2, 'Tapri Chai Point', 'Beverages', '₹10–₹60', 10, 60, '3–6 min', 3, 6, 1, 1, null, 'Designated Campus Pickup Point', 'v2'],
      [3, 'Rolls Junction', 'Rolls & Wraps', '₹70–₹130', 70, 130, '10–15 min', 10, 15, 0, 1, null, 'College Main Gate', 'v3']
    ];

    for (const v of vendors) {
      insertVendor.run(...v);
    }

    const insertItem = db.prepare(`
      INSERT INTO menu_items (
        id, vendor_id, name, price, prep_minutes, is_veg, is_available, category, description, image_key
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const items = [
      [1, 1, 'Veg Sandwich', 40, 8, 1, 1, 'Snacks', 'Light, quick and easy on the pocket.', 'm1'],
      [2, 0, 'Aloo Paratha Combo', 60, 10, 1, 1, 'Combos', 'Affordable and ready in less time.', 'm2'],
      [3, 0, 'Veg Rice Bowl', 80, 15, 1, 1, 'Meals', 'Great choice for a quick and filling lunch.', 'm3'],
      [4, 0, 'Chole Rice', 90, 12, 1, 1, 'Meals', 'Hearty and satisfying.', 'm4'],
      [5, 0, 'Veg Meal Combo', 120, 18, 1, 1, 'Combos', 'A full thali-style meal.', 'm5'],
      [6, 3, 'Chicken Roll', 110, 14, 0, 1, 'Snacks', 'Filling non-veg bite.', 'm6'],
      [7, 2, 'Masala Chai', 15, 3, 1, 1, 'Beverages', 'Quick pick-me-up.', 'm7'],
      [8, 2, 'Cold Coffee', 50, 5, 1, 1, 'Beverages', 'Cool and quick.', 'm8'],
      [9, 1, 'Bun Samosa & Chutney', 35, 6, 1, 1, 'Snacks', 'Crisp campus snack ready in minutes.', 'h4'],
      [10, 3, 'Egg & Cheese Roll', 85, 10, 0, 1, 'Snacks', 'Warm flaky paratha wrap with spiced egg.', 'm6']
    ];

    for (const item of items) {
      insertItem.run(...item);
    }
  }

  ensureColumn(db, 'pickup_config', 'is_configured', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'pickup_config', 'college_name', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'pickup_config', 'pickup_location', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'pickup_config', 'landmark', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'demo_orders', 'college_name', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'demo_orders', 'landmark', "TEXT NOT NULL DEFAULT ''");

  const pickupRow = db.prepare('SELECT COUNT(*) as count FROM pickup_config').get() as { count: number };
  if (pickupRow.count === 0) {
    db.prepare(
      `INSERT INTO pickup_config (
        id, is_configured, college_name, campus_name, pickup_location, landmark,
        pickup_points_json, active_default_point
      ) VALUES (1, 0, '', '', '', '', '[]', '')`
    ).run();
  }
}

function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
