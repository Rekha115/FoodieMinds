import { useState } from 'react';
import { IconPin } from '../components/Icons';
import { PhotoSlot } from '../components/PhotoSlot';
import type { CartState, PickupConfig, ScreenRoute } from '../types/api';

interface CartScreenProps {
  cart: CartState | null;
  pickupConfig: PickupConfig | null;
  onUpdateQty: (itemId: number, quantity: number) => Promise<void>;
  onRemoveItem: (itemId: number) => Promise<void>;
  onSelectPickupPoint: (point: string) => Promise<void>;
  onOpenLocationModal: () => void;
  onCheckout: () => Promise<void>;
  onNavigate: (route: ScreenRoute) => void;
}

export function CartScreen({
  cart,
  pickupConfig,
  onUpdateQty,
  onRemoveItem,
  onSelectPickupPoint,
  onOpenLocationModal,
  onCheckout,
  onNavigate
}: CartScreenProps) {
  const [submitting, setSubmitting] = useState(false);

  if (!cart || cart.items.length === 0) {
    return (
      <div className="empty">
        <h2>Your basket is empty</h2>
        <p>Add something tasty from Demo Vendors or Smart Budget Meals to get started.</p>
        <br />
        <div className="row" style={{ justifyContent: 'center' }}>
          <button type="button" className="b" onClick={() => onNavigate('explore')}>
            Explore Food
          </button>
          <button type="button" className="b2" onClick={() => onNavigate('meals')}>
            Smart Budget Meals
          </button>
        </div>
      </div>
    );
  }

  const isLocationConfigured = Boolean(pickupConfig?.isConfigured);
  const points = isLocationConfigured && pickupConfig?.pickupPoints.length
    ? pickupConfig.pickupPoints
    : [];

  const handleCheckout = async () => {
    if (!isLocationConfigured) {
      onOpenLocationModal();
      return;
    }
    setSubmitting(true);
    try {
      await onCheckout();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <h1 style={{ fontSize: 34, margin: '24px 0' }}>Your Food Basket</h1>

      <div className="two">
        <div className="card" style={{ padding: '12px 20px' }}>
          <p className="m" style={{ marginTop: 6, marginBottom: 6 }}>
            Vendor: <b>{cart.vendorName}</b>{' '}
            <span className="tag" style={{ marginLeft: 6 }}>
              {cart.vendorSourceLabel || 'Demo Vendor Data'}
            </span>
          </p>

          {cart.items.map((item) => (
            <div className="li" key={item.itemId}>
              <PhotoSlot imageKey={item.imageKey} label={item.name} className="th" />
              <div style={{ flex: 1 }}>
                <b>{item.name}</b>
                <div className="m">
                  ₹{item.price} each · {item.prepMinutes} min ·{' '}
                  <button
                    type="button"
                    style={{
                      background: 'none',
                      padding: 0,
                      color: 'var(--o)',
                      fontWeight: 600
                    }}
                    onClick={() => void onRemoveItem(item.itemId)}
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div className="q">
                <button
                  type="button"
                  aria-label={`Decrease quantity of ${item.name}`}
                  onClick={() => void onUpdateQty(item.itemId, item.quantity - 1)}
                >
                  −
                </button>
                <b>{item.quantity}</b>
                <button
                  type="button"
                  aria-label={`Increase quantity of ${item.name}`}
                  onClick={() => void onUpdateQty(item.itemId, item.quantity + 1)}
                >
                  +
                </button>
              </div>
              <b style={{ width: 64, textAlign: 'right' }}>₹{item.lineTotal}</b>
            </div>
          ))}
        </div>

        <div className="sum">
          <h3>Order Summary</h3>
          <div>
            <span>Item subtotal ({cart.itemCount} items)</span>
            <span>₹{cart.subtotal}</span>
          </div>
          <div>
            <span>Campus packaging fee (disclosed)</span>
            <span>₹{cart.packagingFee}</span>
          </div>
          <div style={{ borderTop: '1px solid var(--ln)', marginTop: 6, paddingTop: 8 }}>
            <b>Final Total</b>
            <b>₹{cart.grandTotal}</b>
          </div>

          <div className="row" style={{ justifyContent: 'space-between', marginTop: 18 }}>
            <h4 style={{ margin: 0 }}>Campus Pickup Location</h4>
            <button
              type="button"
              className="footer-link"
              style={{ color: 'var(--o)', fontSize: 12, fontWeight: 700 }}
              onClick={onOpenLocationModal}
            >
              {isLocationConfigured ? 'Edit Location' : 'Add Location'}
            </button>
          </div>

          {!isLocationConfigured ? (
            <div className="pk" style={{ marginTop: 10, flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
              <div className="m" style={{ color: '#242424' }}>
                Please add your college and pickup point before confirming a simulated campus pickup order.
              </div>
              <button type="button" className="b2" onClick={onOpenLocationModal}>
                <IconPin /> Add College &amp; Pickup Location
              </button>
            </div>
          ) : (
            <>
              <div className="m" style={{ marginTop: 6 }}>
                <b>{pickupConfig?.collegeName}</b>
                {pickupConfig?.campusName ? ` · ${pickupConfig.campusName}` : ''}
                {pickupConfig?.landmark ? ` · Landmark: ${pickupConfig.landmark}` : ''}
              </div>
              {points.map((point) => (
                <button
                  type="button"
                  key={point}
                  className={`opt ${(cart.pickupPoint || pickupConfig?.pickupLocation) === point ? 'on' : ''}`}
                  onClick={() => void onSelectPickupPoint(point)}
                >
                  <IconPin /> {point}
                </button>
              ))}
            </>
          )}

          <div className="row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <span className="tag">Proposed Campus Pickup</span>
            <button
              type="button"
              className="footer-link"
              style={{ color: 'var(--o)', fontSize: 12, fontWeight: 600 }}
              onClick={() => onNavigate('pickup')}
            >
              View Pickup Details →
            </button>
          </div>

          <button
            type="button"
            className="b"
            style={{ width: '100%', marginTop: 14 }}
            onClick={() => void handleCheckout()}
            disabled={submitting}
          >
            {submitting
              ? 'Confirming Simulated Order...'
              : isLocationConfigured
                ? 'Confirm Simulated Campus Order'
                : 'Add College Location to Continue'}
          </button>

          <p className="note">
            Safe simulated checkout. No real payment is charged and Swiggy <code>place_food_order</code> is never called automatically.
          </p>
        </div>
      </div>
    </>
  );
}
