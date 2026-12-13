import { getDb } from '../db/database.js';
import type { PickupConfig } from '../types/domain.js';

interface PickupRow {
  campus_name: string;
  pickup_points_json: string;
  active_default_point: string;
}

const PROPOSED_DISCLAIMER =
  'Proposed FoodieMinds campus pilot workflow — not an onboarded Swiggy delivery/pickup partner.';

export const pickupService = {
  getConfig(): PickupConfig {
    const db = getDb();
    const row = db.prepare('SELECT * FROM pickup_config WHERE id = 1').get() as unknown as PickupRow;
    const points = JSON.parse(row.pickup_points_json) as string[];
    return {
      campusName: row.campus_name,
      pickupPoints: points,
      activeDefaultPoint: row.active_default_point,
      isProposedFeature: true,
      disclaimer: PROPOSED_DISCLAIMER
    };
  },

  updateConfig(input: {
    campusName?: string;
    pickupPoints?: string[];
    activeDefaultPoint?: string;
  }): PickupConfig {
    const current = this.getConfig();
    const campusName = (input.campusName ?? current.campusName).trim() || current.campusName;
    const cleanedPoints = Array.isArray(input.pickupPoints)
      ? input.pickupPoints.map((p) => p.trim()).filter(Boolean)
      : current.pickupPoints;
    const pickupPoints = cleanedPoints.length > 0 ? cleanedPoints : current.pickupPoints;
    const activeDefaultPoint =
      input.activeDefaultPoint && pickupPoints.includes(input.activeDefaultPoint)
        ? input.activeDefaultPoint
        : pickupPoints[0];

    const db = getDb();
    db.prepare(
      'UPDATE pickup_config SET campus_name = ?, pickup_points_json = ?, active_default_point = ? WHERE id = 1'
    ).run(campusName, JSON.stringify(pickupPoints), activeDefaultPoint);

    return this.getConfig();
  }
};
