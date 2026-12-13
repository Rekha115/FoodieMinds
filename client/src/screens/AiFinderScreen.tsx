import { useState } from 'react';
import { IconAi, IconClock } from '../components/Icons';
import { PhotoSlot } from '../components/PhotoSlot';
import { useAddFeedback } from '../hooks/useAddFeedback';
import { api } from '../services/apiClient';
import type { McpStatusResponse, MenuItemRecord, RecommendationResponse } from '../types/api';

interface AiFinderScreenProps {
  onAddToCart: (item: MenuItemRecord) => Promise<void> | void;
  mcpStatus: McpStatusResponse | null;
}

export function AiFinderScreen({ onAddToCart, mcpStatus }: AiFinderScreenProps) {
  const { isAdding, isAdded, triggerAdd } = useAddFeedback();
  const [budget, setBudget] = useState(100);
  const [maxPrepTime, setMaxPrepTime] = useState(20);
  const [dietary, setDietary] = useState<'Vegetarian' | 'Non-Vegetarian' | 'Any'>('Vegetarian');
  const [category, setCategory] = useState('');
  const [includeLiveMcp, setIncludeLiveMcp] = useState(false);
  const [result, setResult] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRecommend = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await api.recommendMeals({
        budget,
        maxPrepTime,
        dietary,
        category: category || undefined,
        includeLiveMcp: includeLiveMcp && mcpStatus?.status === 'connected'
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate recommendations');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <form className="ai" onSubmit={handleRecommend}>
        <span className="tag">
          <IconAi size={14} /> Smart Meal Finder
        </span>
        <h1 style={{ fontSize: 34, marginTop: 10 }}>Meet Your Personal Meal Assistant</h1>
        <p className="sub">
          Tell us your budget, available time, dietary preference, and optional category. We rank meals that fit right now.
        </p>

        <div className="fld">
          <label>
            Budget (₹)
            <input
              type="number"
              min={15}
              max={1000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              required
            />
          </label>
          <label>
            Available time (min)
            <input
              type="number"
              min={3}
              max={90}
              value={maxPrepTime}
              onChange={(e) => setMaxPrepTime(Number(e.target.value))}
              required
            />
          </label>
          <label>
            Preference
            <select
              value={dietary}
              onChange={(e) =>
                setDietary(e.target.value as 'Vegetarian' | 'Non-Vegetarian' | 'Any')
              }
            >
              <option value="Vegetarian">Vegetarian</option>
              <option value="Non-Vegetarian">Non-Vegetarian</option>
              <option value="Any">Any</option>
            </select>
          </label>
          <label>
            Category (Optional)
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All Categories</option>
              <option value="Meals">Meals</option>
              <option value="Combos">Combos</option>
              <option value="Snacks">Snacks</option>
              <option value="Beverages">Beverages</option>
            </select>
          </label>
        </div>

        {mcpStatus?.status === 'connected' && (
          <label className="row" style={{ fontSize: 13, marginBottom: 14, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={includeLiveMcp}
              onChange={(e) => setIncludeLiveMcp(e.target.checked)}
            />
            Also check live Swiggy MCP dishes (requires connected Swiggy session)
          </label>
        )}

        <button type="submit" className="b" disabled={loading}>
          <IconAi size={16} /> {loading ? 'Finding best matches...' : 'Find My Meal'}
        </button>
      </form>

      {error && (
        <div className="status-strip">
          <span style={{ color: '#c62828' }}>{error}</span>
        </div>
      )}

      {result && (
        <section>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2>Your Smart Meal Suggestions</h2>
            <span className="tag neutral">{result.engineLabel}</span>
          </div>

          {result.recommendations.length > 0 ? (
            <div className="grid" style={{ marginTop: 12 }}>
              {result.recommendations.map(({ item, explanation }) => (
                <div className="card" key={item.id}>
                  <PhotoSlot
                    imageKey={item.imageKey}
                    imageUrl={item.imageUrl}
                    label={item.name}
                    className="img"
                  />
                  <div className="cb">
                    <span className={`tag ${item.source === 'swiggy_mcp' ? 'g' : ''}`} style={{ marginBottom: 6 }}>
                      {item.sourceLabel}
                    </span>
                    <h4>{item.name}</h4>
                    <div className="m">
                      ₹{item.price} · <IconClock /> {item.prepMinutes} min ·{' '}
                      <span className={`vd ${item.isVeg ? '' : 'nv'}`} />{' '}
                      <span style={{ color: 'var(--g)' }}>Within budget &amp; time</span>
                    </div>
                    <p style={{ fontSize: 14, margin: '8px 0' }}>“{explanation}”</p>
                    <div className="pr">
                      <span className="m">{item.vendorName}</span>
                      <button
                        type="button"
                        className={`b ${isAdded(item.id) ? 'added' : ''}`.trim()}
                        style={{ padding: '9px 16px' }}
                        onClick={() => void triggerAdd(item, onAddToCart)}
                        disabled={item.source === 'swiggy_mcp' || isAdding(item.id)}
                      >
                        {item.source === 'swiggy_mcp'
                          ? 'Live Item'
                          : isAdding(item.id)
                            ? 'Adding...'
                            : isAdded(item.id)
                              ? 'Added ✓'
                              : 'Add to Cart'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">
              Nothing matches under ₹{result.filtersApplied.budget} and {result.filtersApplied.maxPrepTime} min. Try increasing your budget or waiting time.
            </div>
          )}

          <p className="note">{result.sourceNote}</p>
        </section>
      )}
    </>
  );
}
