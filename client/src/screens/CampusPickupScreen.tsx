import { useState } from 'react';
import { CampusMapSvg, DemoQrSvg, IconClock } from '../components/Icons';
import type { DemoOrder, PickupConfig, ScreenRoute } from '../types/api';

interface CampusPickupScreenProps {
  order: DemoOrder | null;
  pickupConfig: PickupConfig | null;
  onSavePickupConfig: (input: {
    campusName: string;
    pickupPoints: string[];
    activeDefaultPoint: string;
  }) => Promise<void>;
  onVendorSimulate: (
    orderId: string,
    action: 'reset' | 'accept_and_prepare' | 'mark_ready' | 'mark_completed'
  ) => Promise<void>;
  onNavigate: (route: ScreenRoute) => void;
}

export function CampusPickupScreen({
  order,
  pickupConfig,
  onSavePickupConfig,
  onVendorSimulate,
  onNavigate
}: CampusPickupScreenProps) {
  const [editing, setEditing] = useState(false);
  const [campusInput, setCampusInput] = useState(pickupConfig?.campusName || 'Main Campus');
  const [pointsText, setPointsText] = useState(
    (pickupConfig?.pickupPoints || ['College Main Gate', 'Designated Campus Pickup Point']).join(', ')
  );
  const [saving, setSaving] = useState(false);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const points = pointsText
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      await onSavePickupConfig({
        campusName: campusInput,
        pickupPoints: points.length ? points : ['College Main Gate'],
        activeDefaultPoint: points[0] || 'College Main Gate'
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ctr">
      <div className="row" style={{ justifyContent: 'center', marginBottom: 14 }}>
        <span className="tag">Proposed FoodieMinds Feature · Pilot Simulation</span>
        <span className="tag neutral">
          Pilot Campus: {pickupConfig?.campusName || 'Main Campus'}
        </span>
      </div>

      {order ? (
        <>
          <div className="ok">✓</div>
          <h1 style={{ fontSize: 32 }}>Your Order Is Confirmed!</h1>
          <p className="sub">
            Your food will be ready for collection at your selected campus pickup point ({order.statusLabel}).
          </p>

          <div className="card cb" style={{ textAlign: 'left' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="tag">Order {order.orderId}</span>
              <span className="tag g">Status: {order.statusLabel}</span>
            </div>

            <p style={{ marginTop: 12 }}>
              <b>{order.vendorName}</b> <span className="tag">Demo Vendor Data</span>
              <br />
              {order.itemsSummary}
              <br />
              <span className="m">
                <IconClock /> Ready in about {order.estimatedPrepMinutes} min · Total: ₹{order.totalAmount}
              </span>
            </p>

            <div className="pk">
              <CampusMapSvg />
              <div>
                <b>
                  {order.campusName} · {order.pickupPoint}
                </b>
                <div className="m">
                  Collection instruction: Show token <b>{order.pickupToken}</b> to the vendor runner at{' '}
                  {order.pickupPoint}. Proposed FoodieMinds workflow — no real campus partner is claimed.
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'center', color: 'var(--t)', paddingTop: 6 }}>
              <DemoQrSvg token={order.pickupToken} />
              <div className="m" style={{ marginTop: 4 }}>
                Demo Pickup Token: <b>{order.pickupToken}</b>
              </div>
            </div>

            <div
              style={{
                marginTop: 18,
                padding: 14,
                borderRadius: 12,
                background: '#fafafa',
                border: '1px solid #ededee'
              }}
            >
              <strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                Controlled Vendor Simulation (Demo Test Action)
              </strong>
              <div className="row">
                <button
                  type="button"
                  className="chip"
                  onClick={() => void onVendorSimulate(order.orderId, 'accept_and_prepare')}
                >
                  Vendor: Accept &amp; Prepare
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => void onVendorSimulate(order.orderId, 'mark_ready')}
                >
                  Vendor: Mark Ready for Pickup
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => void onVendorSimulate(order.orderId, 'mark_completed')}
                >
                  Vendor: Mark Completed
                </button>
              </div>
            </div>
          </div>

          <div className="row" style={{ justifyContent: 'center', marginTop: 18 }}>
            <button type="button" className="b" onClick={() => onNavigate('track')}>
              Track My Order
            </button>
            <button type="button" className="b2" onClick={() => setEditing((v) => !v)}>
              {editing ? 'Hide Pilot Config' : 'Configure Pilot Locations'}
            </button>
            <button type="button" className="chip" onClick={() => onNavigate('home')}>
              Back to Home
            </button>
          </div>
        </>
      ) : (
        <div className="card cb" style={{ textAlign: 'left', marginTop: 12 }}>
          <h1 style={{ fontSize: 28 }}>Campus Pickup Network (Proposed)</h1>
          <p className="sub" style={{ marginTop: 8 }}>
            Instead of doorstep delivery blocked at college gates, students collect pre-ordered meals from designated campus pickup points using a unique order token.
          </p>
          <div className="pk">
            <CampusMapSvg />
            <div>
              <b>Active Pilot College: {pickupConfig?.campusName || 'Main Campus'}</b>
              <div className="m">
                Configured pickup points:{' '}
                {(pickupConfig?.pickupPoints || ['College Main Gate', 'Designated Campus Pickup Point']).join(' · ')}
              </div>
            </div>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button type="button" className="b" onClick={() => onNavigate('explore')}>
              Order from Demo Vendors
            </button>
            <button type="button" className="b2" onClick={() => setEditing((v) => !v)}>
              {editing ? 'Close Configurator' : 'Customize Pilot Campus'}
            </button>
          </div>
        </div>
      )}

      {editing && (
        <form
          className="card cb"
          style={{ textAlign: 'left', marginTop: 18 }}
          onSubmit={handleSaveConfig}
        >
          <h3 style={{ fontSize: 17, marginBottom: 8 }}>Configure Pilot College Pickup Settings</h3>
          <div className="fld" style={{ marginTop: 8 }}>
            <label>
              Pilot College / Campus Name
              <input
                value={campusInput}
                onChange={(e) => setCampusInput(e.target.value)}
                required
              />
            </label>
            <label>
              Pickup Points (comma-separated)
              <input
                value={pointsText}
                onChange={(e) => setPointsText(e.target.value)}
                required
              />
            </label>
          </div>
          <button type="submit" className="b" disabled={saving}>
            {saving ? 'Saving...' : 'Save Pilot Configuration'}
          </button>
        </form>
      )}

      <p className="note">
        {pickupConfig?.disclaimer ||
          'Proposed FoodieMinds campus pilot workflow — not an onboarded Swiggy delivery/pickup partner.'}
      </p>
    </div>
  );
}
