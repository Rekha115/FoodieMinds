import { useEffect, useState } from 'react';
import { FoodCard } from '../components/FoodCard';
import { api } from '../services/apiClient';
import type { MenuItemRecord, VendorRecord } from '../types/api';

interface VendorMenuModalProps {
  vendor: VendorRecord;
  onClose: () => void;
  onAddToCart: (item: MenuItemRecord) => Promise<void> | void;
}

export function VendorMenuModal({ vendor, onClose, onAddToCart }: VendorMenuModalProps) {
  const [items, setItems] = useState<MenuItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        if (vendor.source === 'swiggy_mcp' && vendor.externalId) {
          const res = await api.getSwiggyRestaurantMenu(vendor.externalId, vendor.name);
          if (active) setItems(res.items);
        } else {
          const res = await api.getVendorMenu(vendor.id);
          if (active) setItems(res.items);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load menu');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [vendor]);

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${vendor.name} menu`}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <div>
            <span className={`tag ${vendor.source === 'swiggy_mcp' ? 'g' : ''}`}>
              {vendor.sourceLabel}
            </span>
            <h2 style={{ margin: '6px 0 2px', fontSize: 24 }}>{vendor.name}</h2>
            <p className="m">
              {vendor.cuisine} · {vendor.priceRange} · {vendor.prepTimeRange} · Pickup:{' '}
              {vendor.pickupLocation}
            </p>
          </div>
          <button type="button" className="chip" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <p style={{ color: '#c62828', marginBottom: 12 }}>{error}</p>}

        {loading ? (
          <div className="grid">
            {[1, 2].map((n) => (
              <div key={n} className="skeleton" style={{ height: 210 }} />
            ))}
          </div>
        ) : items.length > 0 ? (
          <div className="grid">
            {items.map((item) => (
              <FoodCard key={item.externalId || item.id} item={item} onAdd={onAddToCart} showSourceTag />
            ))}
          </div>
        ) : (
          <div className="empty">No menu items available for this vendor right now.</div>
        )}
      </div>
    </div>
  );
}
