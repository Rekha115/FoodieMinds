import { CampusMapSvg, DemoQrSvg, IconClock, IconPin } from '../components/Icons';
import type { DemoOrder, PickupConfig, ScreenRoute } from '../types/api';

interface CampusPickupScreenProps {
  order: DemoOrder | null;
  pickupConfig: PickupConfig | null;
  onOpenLocationModal: () => void;
  onVendorSimulate: (
    orderId: string,
    action: 'reset' | 'accept_and_prepare' | 'mark_ready' | 'mark_completed'
  ) => Promise<void>;
  onNavigate: (route: ScreenRoute) => void;
}

function formatCollegeLocation(
  collegeName?: string,
  campusName?: string,
  pickupPoint?: string
): string {
  const parts = [collegeName, campusName, pickupPoint]
    .map((s) => (s || '').trim())
    .filter(Boolean);
  return parts.join(' · ');
}

export function CampusPickupScreen({
  order,
  pickupConfig,
  onOpenLocationModal,
  onVendorSimulate,
  onNavigate
}: CampusPickupScreenProps) {
  const isConfigured = Boolean(pickupConfig?.isConfigured);

  // Use the latest saved config whenever available so location edits immediately reflect across screens
  const displayCollege = (pickupConfig?.isConfigured ? pickupConfig.collegeName : order?.collegeName) || '';
  const displayCampus = (pickupConfig?.isConfigured ? pickupConfig.campusName : order?.campusName) || '';
  const displayPickup = (order?.pickupPoint || pickupConfig?.pickupLocation || '').trim();
  const displayLandmark = (pickupConfig?.isConfigured ? pickupConfig.landmark : order?.landmark) || '';

  const locationHeading =
    formatCollegeLocation(displayCollege, displayCampus, displayPickup) ||
    'Location not configured yet';

  return (
    <div className="ctr">
      <div className="row" style={{ justifyContent: 'center', marginBottom: 14 }}>
        <span className="tag">Proposed FoodieMinds Feature · Pilot Simulation</span>
        {isConfigured && (
          <span className="tag neutral">
            {displayCollege}
            {displayCampus ? ` · ${displayCampus}` : ''}
          </span>
        )}
      </div>

      {!isConfigured && !order ? (
        <div className="card cb" style={{ textAlign: 'left', marginTop: 12 }}>
          <h1 style={{ fontSize: 28 }}>Set Your Campus Pickup Location</h1>
          <p className="sub" style={{ marginTop: 8 }}>
            Add your college name, optional campus name, and preferred pickup gate or point before proceeding with campus pickup.
          </p>
          <div className="row" style={{ marginTop: 12 }}>
            <button type="button" className="b" onClick={onOpenLocationModal}>
              <IconPin /> Add Your College Location
            </button>
            <button type="button" className="b2" onClick={() => onNavigate('explore')}>
              Browse Demo Vendors
            </button>
          </div>
        </div>
      ) : order ? (
        <>
          <div className="ok">✓</div>
          <h1 style={{ fontSize: 32 }}>Your Order Is Confirmed!</h1>
          <p className="sub">
            Your food will be ready for collection at <b>{displayPickup || 'your saved pickup point'}</b> ({order.statusLabel}).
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
                <b>{locationHeading}</b>
                {displayLandmark && (
                  <div className="m" style={{ marginTop: 2 }}>
                    Landmark: {displayLandmark}
                  </div>
                )}
                <div className="m" style={{ marginTop: 4 }}>
                  Collection instruction: Show token <b>{order.pickupToken}</b> to the vendor runner at{' '}
                  <b>{displayPickup}</b>
                  {displayLandmark ? ` (${displayLandmark})` : ''}
                  {displayCollege ? ` — ${displayCollege}` : ''}. Proposed FoodieMinds workflow — not partnered with Swiggy.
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
            <button type="button" className="b2" onClick={onOpenLocationModal}>
              Edit Campus Location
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
            Students collect pre-ordered meals from their saved campus pickup point using a unique order token.
          </p>
          <div className="pk">
            <CampusMapSvg />
            <div>
              <b>{displayCollege}</b>
              {displayCampus && <div className="m">Campus: {displayCampus}</div>}
              <div className="m">
                Designated Pickup Point: <b>{displayPickup}</b>
              </div>
              {displayLandmark && <div className="m">Landmark: {displayLandmark}</div>}
              <div className="m" style={{ marginTop: 4 }}>
                Collection instruction: Meet the vendor runner at {displayPickup}
                {displayLandmark ? ` (${displayLandmark})` : ''} with your confirmed order token.
              </div>
            </div>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button type="button" className="b" onClick={() => onNavigate('explore')}>
              Order from Demo Vendors
            </button>
            <button type="button" className="b2" onClick={onOpenLocationModal}>
              Edit Saved Location
            </button>
          </div>
        </div>
      )}

      <p className="note">
        {pickupConfig?.disclaimer ||
          'Proposed FoodieMinds campus pilot workflow — not partnered with Swiggy or officially onboarded.'}
      </p>
    </div>
  );
}
