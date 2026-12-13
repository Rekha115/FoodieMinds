import { getDb } from '../db/database.js';
import {
  ORDER_STAGE_LABELS,
  type DemoOrder,
  type DemoOrderItem,
  type OrderStage
} from '../types/domain.js';
import { cartService } from './cartService.js';
import { pickupService } from './pickupService.js';

interface DemoOrderRow {
  order_id: string;
  session_id: string;
  pickup_token: string;
  vendor_id: number;
  vendor_name: string;
  items_json: string;
  items_summary: string;
  subtotal: number;
  packaging_fee: number;
  total_amount: number;
  college_name: string;
  campus_name: string;
  pickup_point: string;
  landmark: string;
  estimated_prep_minutes: number;
  stage: number;
  created_at: string;
  updated_at: string;
}

export function mapOrderRow(row: DemoOrderRow): DemoOrder {
  const stage = Math.min(3, Math.max(0, row.stage)) as OrderStage;
  return {
    orderId: row.order_id,
    pickupToken: row.pickup_token,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name,
    items: JSON.parse(row.items_json) as DemoOrderItem[],
    itemsSummary: row.items_summary,
    subtotal: row.subtotal,
    packagingFee: row.packaging_fee,
    totalAmount: row.total_amount,
    collegeName: row.college_name || '',
    campusName: row.campus_name || '',
    pickupPoint: row.pickup_point || '',
    landmark: row.landmark || '',
    estimatedPrepMinutes: row.estimated_prep_minutes,
    stage,
    statusLabel: ORDER_STAGE_LABELS[stage],
    isSimulated: true,
    isProposedPickup: true,
    source: 'demo_campus',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export const orderService = {
  createSimulatedOrder(sessionId = 'default', requestedPickupPoint?: string): DemoOrder {
    const cart = cartService.getCart(sessionId);
    if (cart.items.length === 0) {
      throw new Error('Cannot place simulated order with an empty basket');
    }

    const pickupConfig = pickupService.getConfig();
    if (!pickupConfig.isConfigured) {
      throw new Error('Please add your college and campus pickup location before confirming an order.');
    }

    const pickupPoint = (
      requestedPickupPoint ||
      cart.pickupPoint ||
      pickupConfig.pickupLocation ||
      pickupConfig.activeDefaultPoint
    ).trim();
    const orderNum = Math.floor(1000 + Math.random() * 9000);
    const orderId = `FM-${orderNum}`;
    const pickupToken = `CAMPUS-${orderNum}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

    const items: DemoOrderItem[] = cart.items.map((i) => ({
      itemId: i.itemId,
      name: i.name,
      quantity: i.quantity,
      price: i.price,
      prepMinutes: i.prepMinutes
    }));
    const itemsSummary = items.map((i) => `${i.quantity}× ${i.name}`).join(', ');
    const estimatedPrepMinutes = Math.max(...items.map((i) => i.prepMinutes));
    const now = new Date().toISOString();

    const db = getDb();
    db.prepare(
      `INSERT INTO demo_orders (
        order_id, session_id, pickup_token, vendor_id, vendor_name,
        items_json, items_summary, subtotal, packaging_fee, total_amount,
        college_name, campus_name, pickup_point, landmark, estimated_prep_minutes, stage, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      orderId,
      sessionId,
      pickupToken,
      cart.vendorId ?? 0,
      cart.vendorName ?? 'Campus Vendor',
      JSON.stringify(items),
      itemsSummary,
      cart.subtotal,
      cart.packagingFee,
      cart.grandTotal,
      pickupConfig.collegeName,
      pickupConfig.campusName,
      pickupPoint,
      pickupConfig.landmark,
      estimatedPrepMinutes,
      now,
      now
    );

    cartService.clearCart(sessionId);

    const row = db.prepare('SELECT * FROM demo_orders WHERE order_id = ?').get(orderId) as unknown as DemoOrderRow;
    return mapOrderRow(row);
  }
};
