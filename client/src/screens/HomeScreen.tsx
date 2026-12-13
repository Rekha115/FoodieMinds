import { useEffect, useState } from 'react';
import { FoodCard } from '../components/FoodCard';
import { PhotoSlot } from '../components/PhotoSlot';
import { VendorCard } from '../components/VendorCard';
import { api } from '../services/apiClient';
import type { MenuItemRecord, ScreenRoute, VendorRecord } from '../types/api';

interface HomeScreenProps {
  onNavigate: (route: ScreenRoute) => void;
  onExploreWithFilter: (opts: { search?: string; category?: string }) => void;
  onAddToCart: (item: MenuItemRecord) => Promise<void> | void;
  onOpenVendorMenu: (vendor: VendorRecord) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
}

const CATEGORIES: Array<{ name: string; imageKey: string }> = [
  { name: 'Meals', imageKey: 'cMeals' },
  { name: 'Snacks', imageKey: 'cSnacks' },
  { name: 'Beverages', imageKey: 'cBeverages' },
  { name: 'Combos', imageKey: 'cCombos' }
];

export function HomeScreen({
  onNavigate,
  onExploreWithFilter,
  onAddToCart,
  onOpenVendorMenu,
  searchQuery,
  onSearchQueryChange
}: HomeScreenProps) {
  const [items, setItems] = useState<MenuItemRecord[]>([]);
  const [vendors, setVendors] = useState<VendorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHomeData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [menuRes, vendorRes] = await Promise.all([api.getMenu(), api.getVendors()]);
      setItems(menuRes.items);
      setVendors(vendorRes.vendors);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campus catalog');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHomeData();
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const filteredItems = q
    ? items.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.vendorName.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
      )
    : items.slice(0, 4);

  const popularIds = new Set(filteredItems.map((m) => m.id));
  const nonDupAffordable = items.filter((m) => m.price <= 100 && !popularIds.has(m.id));
  const affordableItems = (
    q ? filteredItems.filter((m) => m.price <= 100) : nonDupAffordable.length ? nonDupAffordable : items.filter((m) => m.price <= 100)
  ).slice(0, 4);

  const filteredVendors = q
    ? vendors.filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.cuisine.toLowerCase().includes(q) ||
          items.some((m) => m.vendorId === v.id && m.name.toLowerCase().includes(q))
      )
    : vendors;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onExploreWithFilter({ search: searchQuery });
  };

  return (
    <>
      <section className="fm-landing">
        <div className="fm-topline">
          <span className="fm-campus">MADE FOR CAMPUS LIFE</span>
        </div>
        <h1>
          Good food, great days.
          <br />
          <span>Discover your next favourite.</span>
        </h1>
        <p>Explore nearby food spots, find meals within your budget and pick up with ease.</p>

        <form className="fm-search" onSubmit={handleSearchSubmit}>
          <span aria-hidden="true">⌖</span>
          <input
            aria-label="Search for dishes, snacks or nearby food spots"
            placeholder="Search for dishes, snacks or nearby food spots"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
          />
          <button type="submit">Explore food&nbsp; →</button>
        </form>

        <div className="fm-feature-grid">
          <button type="button" className="fm-feature" onClick={() => onNavigate('explore')}>
            <div className="fm-feature-copy">
              <b>NEARBY FOOD</b>
              <strong>Find food around you</strong>
              <small>Explore local favourites</small>
            </div>
            <div className="fm-feature-photo">
              <PhotoSlot imageKey="spot1" label="Nearby food" allowReplace={false} />
            </div>
            <span className="fm-arrow" aria-hidden="true">↗</span>
          </button>

          <button type="button" className="fm-feature" onClick={() => onNavigate('meals')}>
            <div className="fm-feature-copy">
              <b>SMART BUDGET MEALS</b>
              <strong>Eat well, spend less</strong>
              <small>Meals from student budgets</small>
            </div>
            <div className="fm-feature-photo">
              <PhotoSlot imageKey="spot2" label="Budget meals" allowReplace={false} />
            </div>
            <span className="fm-arrow" aria-hidden="true">↗</span>
          </button>

          <button type="button" className="fm-feature" onClick={() => onNavigate('pickup')}>
            <div className="fm-feature-copy">
              <b>CAMPUS PICKUP</b>
              <strong>Easy pickup, less waiting</strong>
              <small>Collect at a chosen point</small>
            </div>
            <div className="fm-feature-photo">
              <PhotoSlot imageKey="spot3" label="Campus pickup" allowReplace={false} />
            </div>
            <span className="fm-arrow" aria-hidden="true">↗</span>
          </button>
        </div>
      </section>

      <section className="hero">
        <div>
          <span className="tag">Proposed campus concept</span>
          <h1 style={{ marginTop: 12 }}>
            Good Food. <em>Right Around</em> Your Campus.
          </h1>
          <p className="sub" style={{ marginTop: 12 }}>
            Discover affordable meals from food spots around your college.
          </p>
          <form className="sr" onSubmit={handleSearchSubmit}>
            <input
              aria-label="Search food, meals or nearby stalls"
              placeholder="Search for food, meals or nearby stalls..."
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
            />
            <button type="submit" className="b">
              Search
            </button>
          </form>
          <div className="row">
            <button type="button" className="b" onClick={() => onExploreWithFilter({ search: searchQuery })}>
              Explore Food
            </button>
            <button type="button" className="b2" onClick={() => onNavigate('ai')}>
              Find My Meal
            </button>
          </div>
        </div>

        <div className="collage">
          <PhotoSlot imageKey="h1" label="Indian thali" />
          <PhotoSlot imageKey="h2" label="Aloo paratha" />
          <PhotoSlot imageKey="h3" label="Rice bowl" />
          <PhotoSlot imageKey="h4" label="Campus snacks" />
        </div>
      </section>

      <div className="ban">
        <div>
          <h3>Can’t Get Food Delivered to Campus?</h3>
          <p>
            Discover nearby food spots and collect your meal from a convenient campus pickup point.
          </p>
        </div>
        <button type="button" className="b" onClick={() => onNavigate('explore')}>
          Explore Nearby Food
        </button>
      </div>

      <div className="section-rule" aria-hidden="true" />

      <h2>What are you craving today?</h2>
      <div className="grid category-grid">
        {CATEGORIES.map((cat) => (
          <button
            type="button"
            key={cat.name}
            className="cat"
            onClick={() => onExploreWithFilter({ category: cat.name, search: searchQuery })}
          >
            <PhotoSlot imageKey={cat.imageKey} label={cat.name} className="ci" allowReplace={false} />
            {cat.name}
          </button>
        ))}
      </div>

      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2>{q ? `Matching dishes for “${searchQuery.trim()}”` : 'Popular student picks'}</h2>
        {q && (
          <button type="button" className="chip" onClick={() => onSearchQueryChange('')}>
            Clear Search
          </button>
        )}
      </div>

      {error && (
        <div className="status-strip">
          <span style={{ color: '#c62828' }}>{error}</span>
          <button type="button" className="chip" onClick={() => void loadHomeData()}>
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
      ) : filteredItems.length > 0 ? (
        <div className="grid">
          {filteredItems.map((item) => (
            <FoodCard key={item.id} item={item} onAdd={onAddToCart} showSourceTag />
          ))}
        </div>
      ) : (
        <div className="empty">No dishes match “{searchQuery}”. Try clearing the filter.</div>
      )}

      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2>Affordable meal recommendations (Under ₹100)</h2>
        <button type="button" className="add" onClick={() => onNavigate('meals')}>
          View All Budget Meals →
        </button>
      </div>
      <div className="grid">
        {affordableItems.map((item) => (
          <FoodCard
            key={`aff-${item.id}`}
            item={item}
            onAdd={onAddToCart}
            badgeText={item.price < 50 ? 'Super saver' : 'Student budget'}
          />
        ))}
      </div>

      <h2>{q ? 'Matching campus food spots' : 'Popular near your campus'}</h2>
      {filteredVendors.length > 0 ? (
        <div className="grid">
          {filteredVendors.map((vendor) => (
            <VendorCard key={vendor.id} vendor={vendor} onViewMenu={onOpenVendorMenu} />
          ))}
        </div>
      ) : (
        <div className="empty">No campus vendors match “{searchQuery}”.</div>
      )}
    </>
  );
}
