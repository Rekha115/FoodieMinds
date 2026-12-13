import { getDb } from '../db/database.js';
import type { PickupConfig } from '../types/domain.js';

interface PickupRow {
  is_configured: number;
  college_name: string;
  campus_name: string;
  pickup_location: string;
  landmark: string;
  pickup_points_json: string;
  active_default_point: string;
}

const PROPOSED_DISCLAIMER =
  'Proposed FoodieMinds campus pilot workflow — not partnered with Swiggy or officially onboarded.';

export const pickupService = {
  getConfig(): PickupConfig {
    const db = getDb();
    const row = db.prepare('SELECT * FROM pickup_config WHERE id = 1').get() as unknown as PickupRow;
    const isConfigured = row.is_configured === 1 && Boolean(row.college_name.trim()) && Boolean(row.pickup_location.trim());
    let points: string[] = [];
    try {
      points = JSON.parse(row.pickup_points_json) as string[];
    } catch {
      points = [];
    }

    if (!isConfigured) {
      return {
        isConfigured: false,
        collegeName: '',
        campusName: '',
        pickupLocation: '',
        landmark: '',
        pickupPoints: [],
        activeDefaultPoint: '',
        isProposedFeature: true,
        disclaimer: PROPOSED_DISCLAIMER
      };
    }

    const pickupLocation = row.pickup_location.trim();
    const cleanPoints = Array.from(
      new Set([pickupLocation, ...points.map((p) => p.trim()).filter(Boolean)])
    );

    return {
      isConfigured: true,
      collegeName: row.college_name.trim(),
      campusName: row.campus_name.trim(),
      pickupLocation,
      landmark: row.landmark.trim(),
      pickupPoints: cleanPoints,
      activeDefaultPoint: row.active_default_point.trim() || pickupLocation,
      isProposedFeature: true,
      disclaimer: PROPOSED_DISCLAIMER
    };
  },

  updateConfig(input: {
    collegeName?: string;
    campusName?: string;
    pickupLocation?: string;
    landmark?: string;
    pickupPoints?: string[];
    activeDefaultPoint?: string;
  }): PickupConfig {
    const collegeName = (input.collegeName ?? '').trim();
    const campusName = (input.campusName ?? '').trim();
    const pickupLocation = (input.pickupLocation ?? '').trim();
    const landmark = (input.landmark ?? '').trim();

    if (!collegeName) {
      throw new Error('College / University Name is required.');
    }
    if (!pickupLocation) {
      throw new Error('Pickup Location / Address is required.');
    }

    const extraPoints = Array.isArray(input.pickupPoints)
      ? input.pickupPoints.map((p) => p.trim()).filter(Boolean)
      : [];
    const pickupPoints = Array.from(new Set([pickupLocation, ...extraPoints]));
    const activeDefaultPoint =
      input.activeDefaultPoint && pickupPoints.includes(input.activeDefaultPoint.trim())
        ? input.activeDefaultPoint.trim()
        : pickupLocation;

    const db = getDb();
    db.prepare(
      `UPDATE pickup_config
       SET is_configured = 1,
           college_name = ?,
           campus_name = ?,
           pickup_location = ?,
           landmark = ?,
           pickup_points_json = ?,
           active_default_point = ?
       WHERE id = 1`
    ).run(
      collegeName,
      campusName,
      pickupLocation,
      landmark,
      JSON.stringify(pickupPoints),
      activeDefaultPoint
    );

    // Keep existing cart sessions & demo orders in sync without losing any items or orders
    db.prepare('UPDATE cart_sessions SET pickup_point = ?, updated_at = ?').run(
      activeDefaultPoint,
      new Date().toISOString()
    );
    db.prepare(
      `UPDATE demo_orders
       SET college_name = ?,
           campus_name = ?,
           pickup_point = ?,
           landmark = ?,
           updated_at = ?`
    ).run(collegeName, campusName, activeDefaultPoint, landmark, new Date().toISOString());

    return this.getConfig();
  }
};
