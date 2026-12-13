import { getDb } from '../db/database.js';
import type { CartLineItem, CartState } from '../types/domain.js';
import { pickupService } from './pickupService.js';

const DEMO_PACKAGING_FEE = 5;

interface CartJoinRow {
  item_id: number;
  quantity: number;
  name: string;
  price: number;
  prep_minutes: number;
  is_veg: number;
  category: string;
  vendor_id: number;
  vendor_name: string;
  image_key: string;
}

export const cartService = {
  ensureSession(sessionId = 'default'): string {
    const db = getDb();
    const existing = db
      .prepare('SELECT pickup_point FROM cart_sessions WHERE session_id = ?')
      .get(sessionId) as { pickup_point: string } | undefined;

    if (existing) {
      return existing.pickup_point;
    }

    const cfg = pickupService.getConfig();
    const defaultPoint = cfg.isConfigured ? cfg.activeDefaultPoint || cfg.pickupLocation : '';
    db.prepare(
      'INSERT INTO cart_sessions (session_id, pickup_point, updated_at) VALUES (?, ?, ?)'
    ).run(sessionId, defaultPoint, new Date().toISOString());
    return defaultPoint;
  },

  getCart(sessionId = 'default'): CartState {
    const db = getDb();
    const pickupPoint = this.ensureSession(sessionId);

    const rows = db
      .prepare(
        `SELECT c.item_id, c.quantity, m.name, m.price, m.prep_minutes, m.is_veg, m.category,
                m.vendor_id, v.name AS vendor_name, m.image_key
         FROM cart_items c
         JOIN menu_items m ON m.id = c.item_id
         JOIN vendors v ON v.id = m.vendor_id
         WHERE c.session_id = ?
         ORDER BY m.id ASC`
      )
      .all(sessionId) as unknown as CartJoinRow[];

    const items: CartLineItem[] = rows.map((r) => ({
      itemId: r.item_id,
      name: r.name,
      price: r.price,
      quantity: r.quantity,
      lineTotal: r.price * r.quantity,
      prepMinutes: r.prep_minutes,
      isVeg: r.is_veg === 1,
      category: r.category,
      vendorId: r.vendor_id,
      vendorName: r.vendor_name,
      imageKey: r.image_key,
      source: 'demo_campus'
    }));

    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
    const packagingFee = items.length > 0 ? DEMO_PACKAGING_FEE : 0;
    const uniqueVendors = Array.from(new Set(items.map((i) => i.vendorName)));
    const vendorId = items.length > 0 ? items[0].vendorId : null;
    const vendorName =
      uniqueVendors.length === 0
        ? null
        : uniqueVendors.length === 1
          ? uniqueVendors[0]
          : `${uniqueVendors[0]} (+${uniqueVendors.length - 1} more campus spot${uniqueVendors.length > 2 ? 's' : ''})`;

    return {
      sessionId,
      vendorId,
      vendorName,
      vendorSourceLabel: items.length > 0 ? 'Demo Vendor Data' : null,
      items,
      itemCount,
      subtotal,
      packagingFee,
      feeDisclosure:
        items.length > 0
          ? `Includes ₹${DEMO_PACKAGING_FEE} demo campus pickup packaging fee`
          : 'No fees when basket is empty',
      grandTotal: subtotal + packagingFee,
      pickupPoint
    };
  },

  addItem(sessionId = 'default', itemId: number, delta = 1): CartState {
    const db = getDb();
    this.ensureSession(sessionId);

    const exists = db.prepare('SELECT id FROM menu_items WHERE id = ?').get(itemId) as
      | { id: number }
      | undefined;
    if (!exists) {
      throw new Error(`Menu item ${itemId} does not exist in demo catalog`);
    }

    const row = db
      .prepare('SELECT quantity FROM cart_items WHERE session_id = ? AND item_id = ?')
      .get(sessionId, itemId) as { quantity: number } | undefined;

    const nextQty = (row?.quantity ?? 0) + delta;
    if (nextQty <= 0) {
      db.prepare('DELETE FROM cart_items WHERE session_id = ? AND item_id = ?').run(sessionId, itemId);
    } else if (row) {
      db.prepare('UPDATE cart_items SET quantity = ? WHERE session_id = ? AND item_id = ?').run(
        nextQty,
        sessionId,
        itemId
      );
    } else {
      db.prepare('INSERT INTO cart_items (session_id, item_id, quantity) VALUES (?, ?, ?)').run(
        sessionId,
        itemId,
        nextQty
      );
    }

    db.prepare('UPDATE cart_sessions SET updated_at = ? WHERE session_id = ?').run(
      new Date().toISOString(),
      sessionId
    );

    return this.getCart(sessionId);
  },

  setItemQuantity(sessionId = 'default', itemId: number, quantity: number): CartState {
    const db = getDb();
    this.ensureSession(sessionId);

    if (quantity <= 0) {
      db.prepare('DELETE FROM cart_items WHERE session_id = ? AND item_id = ?').run(sessionId, itemId);
    } else {
      const row = db
        .prepare('SELECT quantity FROM cart_items WHERE session_id = ? AND item_id = ?')
        .get(sessionId, itemId) as { quantity: number } | undefined;
      if (row) {
        db.prepare('UPDATE cart_items SET quantity = ? WHERE session_id = ? AND item_id = ?').run(
          quantity,
          sessionId,
          itemId
        );
      } else {
        db.prepare('INSERT INTO cart_items (session_id, item_id, quantity) VALUES (?, ?, ?)').run(
          sessionId,
          itemId,
          quantity
        );
      }
    }

    db.prepare('UPDATE cart_sessions SET updated_at = ? WHERE session_id = ?').run(
      new Date().toISOString(),
      sessionId
    );
    return this.getCart(sessionId);
  },

  removeItem(sessionId = 'default', itemId: number): CartState {
    const db = getDb();
    db.prepare('DELETE FROM cart_items WHERE session_id = ? AND item_id = ?').run(sessionId, itemId);
    return this.getCart(sessionId);
  },

  setPickupPoint(sessionId = 'default', pickupPoint: string): CartState {
    const db = getDb();
    this.ensureSession(sessionId);
    const cleaned = pickupPoint.trim();
    if (!cleaned) {
      throw new Error('Pickup point cannot be empty');
    }
    db.prepare('UPDATE cart_sessions SET pickup_point = ?, updated_at = ? WHERE session_id = ?').run(
      cleaned,
      new Date().toISOString(),
      sessionId
    );
    return this.getCart(sessionId);
  },

  clearCart(sessionId = 'default'): CartState {
    const db = getDb();
    db.prepare('DELETE FROM cart_items WHERE session_id = ?').run(sessionId);
    return this.getCart(sessionId);
  }
};
