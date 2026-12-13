import { useEffect, useState } from 'react';
import { FoodCard } from '../components/FoodCard';
import { api } from '../services/apiClient';
import type { MenuItemRecord } from '../types/api';

interface SmartMealsScreenProps {
  onAddToCart: (item: MenuItemRecord) => Promise<void> | void;
}

const BUDGET_TIERS: Array<{ label: string; tier: 1 | 2 | 3 }> = [
  { label: 'Under ₹50', tier: 1 },
  { label: '₹50–₹100', tier: 2 },
  { label: '₹100–₹150', tier: 3 }
];

export function SmartMealsScreen({ onAddToCart }: SmartMealsScreenProps) {
  const [tier, setTier] = useState<0 | 1 | 2 | 3>(0);
  const [vegOnly, setVegOnly] = useState(false);
  const [items, setItems] = useState<MenuItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMeals = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getBudgetMeals(tier, vegOnly);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load budget meals');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMeals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier, vegOnly]);

  return (
    <>
      <section className="hero" style={{ textAlign: 'center', gridTemplateColumns: '1fr' }}>
        <div>
          <span className="tag">Demo Vendor Data · Budget Discovery</span>
          <h1 style={{ marginTop: 10 }}>
            Eat Well. <em>Spend Less.</em>
          </h1>
          <p className="sub">Affordable meals curated for college student budgets.</p>

          <div className="row" style={{ justifyContent: 'center' }}>
            {BUDGET_TIERS.map((b) => (
              <button
                type="button"
                key={b.tier}
                className={`chip big ${tier === b.tier ? 'on' : ''}`}
                onClick={() => setTier((prev) => (prev === b.tier ? 0 : b.tier))}
              >
                {b.label}
              </button>
            ))}
            <button
              type="button"
              className={`chip big ${vegOnly ? 'on' : ''}`}
              onClick={() => setVegOnly((v) => !v)}
            >
              Veg Only
            </button>
          </div>
          {tier !== 0 && (
            <p className="note">Showing meals in selected budget tier. Click the active filter again to view all.</p>
          )}
        </div>
      </section>

      {error && (
        <div className="status-strip">
          <span style={{ color: '#c62828' }}>{error}</span>
          <button type="button" className="chip" onClick={() => void loadMeals()}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="skeleton" />
          ))}
        </div>
      ) : items.length > 0 ? (
        <div className="grid">
          {items.map((item) => (
            <FoodCard
              key={item.id}
              item={item}
              onAdd={onAddToCart}
              showSourceTag
              badgeText={
                item.price < 50 ? 'Super saver' : item.price <= 100 ? 'Great value' : 'Full meal'
              }
            />
          ))}
        </div>
      ) : (
        <div className="empty">No meals found in this budget range.</div>
      )}
    </>
  );
}
