import { useEffect, useState } from 'react';
import { FoodCard } from '../components/FoodCard';
import { VendorCard } from '../components/VendorCard';
import { api } from '../services/apiClient';
import type { McpStatusResponse, MenuItemRecord, VendorRecord } from '../types/api';

interface ExploreScreenProps {
  initialSearch: string;
  initialCategory: string;
  onSyncFilter: (search: string, category: string) => void;
  onAddToCart: (item: MenuItemRecord) => Promise<void> | void;
  mcpStatus: McpStatusResponse | null;
  onOpenMcpModal: () => void;
  onOpenVendorMenu: (vendor: VendorRecord) => void;
}

const CATEGORIES = ['', 'Meals', 'Snacks', 'Beverages', 'Combos'];

export function ExploreScreen({
  initialSearch,
  initialCategory,
  onSyncFilter,
  onAddToCart,
  mcpStatus,
  onOpenMcpModal,
  onOpenVendorMenu
}: ExploreScreenProps) {
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [vegOnly, setVegOnly] = useState(false);
  const [fastOnly, setFastOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'price_asc' | 'prep_asc' | ''>('');
  const [demoVendors, setDemoVendors] = useState<VendorRecord[]>([]);
  const [matchingDishes, setMatchingDishes] = useState<MenuItemRecord[]>([]);
  const [liveVendors, setLiveVendors] = useState<VendorRecord[]>([]);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [loadingDemo, setLoadingDemo] = useState(true);
  const [loadingLive, setLoadingLive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const fetchDemoCatalog = async () => {
    setLoadingDemo(true);
    setError(null);
    try {
      const [vendorRes, dishRes] = await Promise.all([
        api.getVendors({ search, vegOnly, fastOnly, category, sortBy }),
        api.getMenu({ search, vegOnly, category })
      ]);
      setDemoVendors(vendorRes.vendors);
      setMatchingDishes(dishRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch demo campus vendors');
    } finally {
      setLoadingDemo(false);
    }
  };

  useEffect(() => {
    void fetchDemoCatalog();
    onSyncFilter(search, category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, vegOnly, fastOnly, category, sortBy]);

  const fetchLiveSwiggy = async () => {
    setLoadingLive(true);
    setLiveError(null);
    try {
      const res = await api.searchSwiggyRestaurants(search);
      setLiveVendors(res.restaurants);
    } catch (err) {
      setLiveVendors([]);
      setLiveError(err instanceof Error ? err.message : 'Could not fetch live Swiggy MCP restaurants');
    } finally {
      setLoadingLive(false);
    }
  };

  const isConnected = mcpStatus?.status === 'connected';

  return (
    <>
      <h1 style={{ fontSize: 34, marginTop: 24 }}>Explore Food Near Your Campus</h1>
      <p className="sub">
        Discover nearby campus stalls, dhabas, and authorized Swiggy Food MCP partners.
      </p>

      <div className="status-strip">
        <div>
          <strong>Data Source Status:</strong>{' '}
          <span className={`tag ${isConnected ? 'g' : ''}`} style={{ marginLeft: 6 }}>
            {isConnected ? 'Live MCP Data' : 'MCP Not Connected · Showing Demo Data'}
          </span>
        </div>
        <div className="row">
          {isConnected ? (
            <button
              type="button"
              className="add"
              onClick={() => void fetchLiveSwiggy()}
              disabled={loadingLive}
            >
              {loadingLive ? 'Querying Swiggy MCP...' : 'Query Live Swiggy MCP'}
            </button>
          ) : (
            <button type="button" className="add" onClick={onOpenMcpModal}>
              Connect Swiggy MCP (OAuth 2.1)
            </button>
          )}
        </div>
      </div>

      <div className="sr" style={{ marginTop: 0 }}>
        <input
          aria-label="Search by vendor or dish"
          placeholder="Search for food, dishes, or nearby stalls..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button type="button" className="chip" onClick={() => setSearch('')}>
            Clear
          </button>
        )}
      </div>

      <div className="row">
        {CATEGORIES.map((c) => (
          <button
            type="button"
            key={c || 'all'}
            className={`chip ${category === c ? 'on' : ''}`}
            onClick={() => setCategory(c)}
          >
            {c || 'All'}
          </button>
        ))}

        <button
          type="button"
          className={`chip ${vegOnly ? 'on' : ''}`}
          onClick={() => setVegOnly((v) => !v)}
        >
          Vegetarian
        </button>

        <button
          type="button"
          className={`chip ${sortBy === 'price_asc' ? 'on' : ''}`}
          onClick={() => setSortBy((s) => (s === 'price_asc' ? '' : 'price_asc'))}
        >
          Price: Low to High
        </button>

        <button
          type="button"
          className={`chip ${sortBy === 'prep_asc' ? 'on' : ''}`}
          onClick={() => setSortBy((s) => (s === 'prep_asc' ? '' : 'prep_asc'))}
        >
          Prep Time: Fastest
        </button>

        <button
          type="button"
          className={`chip ${fastOnly ? 'on' : ''}`}
          onClick={() => setFastOnly((f) => !f)}
        >
          Under 10 min
        </button>
      </div>

      {isConnected && (
        <section style={{ marginTop: 28 }}>
          <h2>
            Live Swiggy MCP Restaurants{' '}
            <span className="tag g" style={{ verticalAlign: 'middle' }}>
              Live MCP Data
            </span>
          </h2>
          {liveError && (
            <div className="status-strip">
              <span style={{ color: '#c62828' }}>{liveError}</span>
              <button type="button" className="chip" onClick={() => void fetchLiveSwiggy()}>
                Retry Swiggy MCP
              </button>
            </div>
          )}
          {loadingLive ? (
            <div className="grid">
              {[1, 2].map((n) => (
                <div key={n} className="skeleton" />
              ))}
            </div>
          ) : liveVendors.length > 0 ? (
            <div className="grid">
              {liveVendors.map((v) => (
                <VendorCard key={`live-${v.externalId || v.id}`} vendor={v} onViewMenu={onOpenVendorMenu} />
              ))}
            </div>
          ) : (
            <p className="m">
              Click <strong>Query Live Swiggy MCP</strong> to run <code>get_addresses</code> +{' '}
              <code>search_restaurants</code> against your authorized Swiggy account.
            </p>
          )}
        </section>
      )}

      <h2 style={{ marginTop: 28 }}>
        Local Campus Vendors{' '}
        <span className="tag" style={{ verticalAlign: 'middle' }}>
          Demo Vendor Data
        </span>
      </h2>
      <p className="sub">
        Separate local campus demo database representing dhabas and stalls around college gates.
      </p>

      {error && (
        <div className="status-strip">
          <span style={{ color: '#c62828' }}>{error}</span>
          <button type="button" className="chip" onClick={() => void fetchDemoCatalog()}>
            Retry
          </button>
        </div>
      )}

      {loadingDemo ? (
        <div className="grid" style={{ marginTop: 16 }}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="skeleton" />
          ))}
        </div>
      ) : demoVendors.length > 0 ? (
        <div className="grid" style={{ marginTop: 16 }}>
          {demoVendors.map((vendor) => (
            <VendorCard key={vendor.id} vendor={vendor} onViewMenu={onOpenVendorMenu} />
          ))}
        </div>
      ) : (
        <div className="empty">No campus spots match these filters.</div>
      )}

      {(search.trim() || category || vegOnly) && (
        <section style={{ marginTop: 32 }}>
          <h2>Matching Campus Dishes</h2>
          {matchingDishes.length > 0 ? (
            <div className="grid">
              {matchingDishes.map((item) => (
                <FoodCard key={item.id} item={item} onAdd={onAddToCart} showSourceTag />
              ))}
            </div>
          ) : (
            <p className="m">No matching dishes for the selected filters.</p>
          )}
        </section>
      )}
    </>
  );
}
