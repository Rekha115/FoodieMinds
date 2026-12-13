import { getDb } from '../db/database.js';
import type { DemoOrder, OrderStage } from '../types/domain.js';
import { mcpService } from './mcpService.js';
import { mapOrderRow } from './orderService.js';

export type VendorSimulationAction = 'accept_and_prepare' | 'mark_ready' | 'mark_completed' | 'reset';

export const trackingService = {
  listDemoOrders(sessionId?: string): DemoOrder[] {
    const db = getDb();
    const rows = sessionId
      ? (db
          .prepare('SELECT * FROM demo_orders WHERE session_id = ? ORDER BY created_at DESC LIMIT 20')
          .all(sessionId) as unknown[])
      : (db.prepare('SELECT * FROM demo_orders ORDER BY created_at DESC LIMIT 20').all() as unknown[]);
    return rows.map((r) => mapOrderRow(r as Parameters<typeof mapOrderRow>[0]));
  },

  getDemoOrder(orderId: string): DemoOrder | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM demo_orders WHERE order_id = ?').get(orderId) as unknown;
    if (!row) return null;
    return mapOrderRow(row as Parameters<typeof mapOrderRow>[0]);
  },

  advanceStage(orderId: string): DemoOrder {
    const order = this.getDemoOrder(orderId);
    if (!order) {
      throw new Error(`Demo order ${orderId} not found`);
    }
    const nextStage = Math.min(3, order.stage + 1) as OrderStage;
    return this.setStage(orderId, nextStage);
  },

  applyVendorAction(orderId: string, action: VendorSimulationAction): DemoOrder {
    const stageMap: Record<VendorSimulationAction, OrderStage> = {
      reset: 0,
      accept_and_prepare: 1,
      mark_ready: 2,
      mark_completed: 3
    };
    return this.setStage(orderId, stageMap[action]);
  },

  setStage(orderId: string, stage: OrderStage): DemoOrder {
    const existing = this.getDemoOrder(orderId);
    if (!existing) {
      throw new Error(`Demo order ${orderId} not found`);
    }
    const db = getDb();
    db.prepare('UPDATE demo_orders SET stage = ?, updated_at = ? WHERE order_id = ?').run(
      stage,
      new Date().toISOString(),
      orderId
    );
    return this.getDemoOrder(orderId)!;
  },

  async trackLiveSwiggyOrder(orderId?: string): Promise<{
    ok: boolean;
    data?: unknown;
    error?: string;
  }> {
    const args: Record<string, unknown> = {};
    if (orderId) args.orderId = orderId;
    const res = await mcpService.callTool('track_food_order', args);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    return { ok: true, data: res.data };
  }
};
