import { useState } from 'react';
import { CampusMapSvg, IconClock } from '../components/Icons';
import type { DemoOrder, McpStatusResponse, ScreenRoute } from '../types/api';

interface OrderTrackingScreenProps {
  orders: DemoOrder[];
  activeOrder: DemoOrder | null;
  onSelectOrder: (orderId: string) => void;
  onAdvanceStage: (orderId: string) => Promise<void>;
  onVendorSimulate: (
    orderId: string,
    action: 'reset' | 'accept_and_prepare' | 'mark_ready' | 'mark_completed'
  ) => Promise<void>;
  mcpStatus: McpStatusResponse | null;
  onNavigate: (route: ScreenRoute) => void;
}

const STAGES = ['Order Confirmed', 'Preparing', 'Ready for Pickup', 'Completed'];

export function OrderTrackingScreen({
  orders,
  activeOrder,
  onSelectOrder,
  onAdvanceStage,
  onVendorSimulate,
  mcpStatus,
  onNavigate
}: OrderTrackingScreenProps) {
  const [liveTrackJson, setLiveTrackJson] = useState<string | null>(null);
  const [liveTrackErr, setLiveTrackErr] = useState<string | null>(null);

  const checkLiveSwiggyTracking = async () => {
    setLiveTrackErr(null);
    try {
      const qs = new URLSearchParams();
      const res = await fetch(`/api/swiggy/orders/track?${qs.toString()}`);
      const json = (await res.json()) as { ok?: boolean; data?: unknown; error?: string };
      if (!res.ok || !json.ok) {
        setLiveTrackErr(json.error || 'No authorized Swiggy orders found');
        setLiveTrackJson(null);
      } else {
        setLiveTrackJson(JSON.stringify(json.data, null, 2));
      }
    } catch (err) {
      setLiveTrackErr(err instanceof Error ? err.message : 'Unable to query Swiggy MCP tracking');
    }
  };

  if (!activeOrder) {
    return (
      <div className="empty">
        <span aria-hidden="true">📦</span>
        <h2>No simulated campus orders yet</h2>
        <p className="m" style={{ marginTop: 6 }}>
          Add meals to your basket and confirm simulated checkout to track an order through pickup.
        </p>
        <br />
        <button type="button" className="b" onClick={() => onNavigate('explore')}>
          Explore Food
        </button>
      </div>
    );
  }

  return (
    <div className="ctr" style={{ textAlign: 'left' }}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <span className="tag">Simulated Campus Tracking (Proposed Workflow)</span>
        <span className="tag neutral">Token: {activeOrder.pickupToken}</span>
      </div>

      <h1 style={{ fontSize: 32 }}>Track Your Order</h1>
      <p className="sub">
        {activeOrder.orderId} · {activeOrder.vendorName} · {activeOrder.itemsSummary} ·{' '}
        <b>₹{activeOrder.totalAmount}</b>
      </p>

      {orders.length > 1 && (
        <div className="row" style={{ marginBottom: 14 }}>
          <span className="m">Recent Demo Orders:</span>
          {orders.slice(0, 5).map((o) => (
            <button
              type="button"
              key={o.orderId}
              className={`chip ${o.orderId === activeOrder.orderId ? 'on' : ''}`}
              onClick={() => onSelectOrder(o.orderId)}
            >
              {o.orderId} ({o.statusLabel})
            </button>
          ))}
        </div>
      )}

      <ul className="tl">
        {STAGES.map((label, idx) => {
          const isDone = idx < activeOrder.stage || (activeOrder.stage === 3 && idx === 3);
          const isActive = idx === activeOrder.stage && activeOrder.stage < 3;
          const liClass = isDone ? 'd' : isActive ? 'a' : '';
          return (
            <li key={label} className={liClass}>
              <i>{isDone ? '✓' : idx + 1}</i>
              <div>
                <b>{label}</b>
                <div className="m">
                  {isDone ? 'Done' : isActive ? 'In progress' : 'Pending'}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="pk">
        <CampusMapSvg />
        <div>
          <b>
            {[activeOrder.collegeName, activeOrder.campusName, activeOrder.pickupPoint]
              .map((s) => (s || '').trim())
              .filter(Boolean)
              .join(' · ')}
          </b>
          {activeOrder.landmark && (
            <div className="m">Landmark: {activeOrder.landmark}</div>
          )}
          <div className="m">
            <IconClock />{' '}
            {activeOrder.stage < 2
              ? `Estimated preparation: ~${activeOrder.estimatedPrepMinutes} min`
              : activeOrder.stage === 2
                ? `Ready now at ${activeOrder.pickupPoint}${activeOrder.landmark ? ` (${activeOrder.landmark})` : ''}. Show token ${activeOrder.pickupToken}.`
                : 'Order completed. Enjoy your meal!'}
          </div>
        </div>
      </div>

      <div className="card cb" style={{ marginBottom: 16 }}>
        <strong style={{ fontSize: 13, marginBottom: 8, display: 'block' }}>
          Controlled Demo Status Updates (Student &amp; Vendor Simulation)
        </strong>
        <div className="row">
          <button
            type="button"
            className="b2"
            onClick={() => void onAdvanceStage(activeOrder.orderId)}
            disabled={activeOrder.stage >= 3}
          >
            Demo: Advance Stage
          </button>
          <button
            type="button"
            className="chip"
            onClick={() => void onVendorSimulate(activeOrder.orderId, 'mark_ready')}
          >
            Vendor: Mark Ready
          </button>
          <button
            type="button"
            className="chip"
            onClick={() => void onVendorSimulate(activeOrder.orderId, 'reset')}
          >
            Reset Demo Stages
          </button>
          <button type="button" className="b" onClick={() => onNavigate('pickup')}>
            View Pickup Pass &amp; QR
          </button>
        </div>
      </div>

      {mcpStatus?.status === 'connected' && (
        <div className="card cb" style={{ marginBottom: 16 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong style={{ fontSize: 13 }}>Swiggy MCP Live Order Tracking Check</strong>
            <button type="button" className="add" onClick={() => void checkLiveSwiggyTracking()}>
              Check Swiggy track_food_order
            </button>
          </div>
          {liveTrackErr && <p className="note" style={{ color: '#c62828' }}>{liveTrackErr}</p>}
          {liveTrackJson && (
            <pre style={{ fontSize: 12, marginTop: 8, overflowX: 'auto' }}>{liveTrackJson}</pre>
          )}
        </div>
      )}

      <p className="note">
        Simulated tracking for campus demo orders. Real Swiggy tracking uses MCP <code>track_food_order</code> only for authorized live Swiggy orders.
      </p>
    </div>
  );
}
