import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CampusLocationModal,
  type CampusLocationInput
} from './components/CampusLocationModal';
import { Footer, Header, MobileNav } from './components/LayoutChrome';
import { McpConnectModal } from './components/McpConnectModal';
import { VendorMenuModal } from './components/VendorMenuModal';
import { AiFinderScreen } from './screens/AiFinderScreen';
import { CampusPickupScreen } from './screens/CampusPickupScreen';
import { CartScreen } from './screens/CartScreen';
import { ExploreScreen } from './screens/ExploreScreen';
import { HomeScreen } from './screens/HomeScreen';
import { OrderTrackingScreen } from './screens/OrderTrackingScreen';
import { SmartMealsScreen } from './screens/SmartMealsScreen';
import { api } from './services/apiClient';
import type {
  CartState,
  DemoOrder,
  McpStatusResponse,
  MenuItemRecord,
  PickupConfig,
  ScreenRoute,
  VendorRecord
} from './types/api';

const VALID_ROUTES: ScreenRoute[] = [
  'home',
  'explore',
  'meals',
  'ai',
  'cart',
  'pickup',
  'track'
];

function getInitialRoute(): ScreenRoute {
  const hash = window.location.hash.replace(/^#/, '') as ScreenRoute;
  return VALID_ROUTES.includes(hash) ? hash : 'home';
}

export function App() {
  const [route, setRoute] = useState<ScreenRoute>(getInitialRoute);
  const [searchQuery, setSearchQuery] = useState('');
  const [exploreCategory, setExploreCategory] = useState('');
  const [cart, setCart] = useState<CartState | null>(null);
  const [pickupConfig, setPickupConfig] = useState<PickupConfig | null>(null);
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [mcpStatus, setMcpStatus] = useState<McpStatusResponse | null>(null);
  const [mcpModalOpen, setMcpModalOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<VendorRecord | null>(null);
  const [toast, setToast] = useState<{
    id: number;
    text: string;
    variant: 'success' | 'error';
    leaving: boolean;
  } | null>(null);
  const toastLeaveTimerRef = useRef<number | null>(null);
  const toastClearTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    if (toastLeaveTimerRef.current) window.clearTimeout(toastLeaveTimerRef.current);
    if (toastClearTimerRef.current) window.clearTimeout(toastClearTimerRef.current);

    const id = Date.now();
    setToast({ id, text: message, variant, leaving: false });

    toastLeaveTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? { ...prev, leaving: true } : prev));
    }, 2300);

    toastClearTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastLeaveTimerRef.current) window.clearTimeout(toastLeaveTimerRef.current);
      if (toastClearTimerRef.current) window.clearTimeout(toastClearTimerRef.current);
    };
  }, []);

  const refreshMcpStatus = useCallback(async () => {
    try {
      const s = await api.getMcpStatus(true);
      setMcpStatus(s);
    } catch {
      // Backend might be restarting; keep existing status
    }
  }, []);

  const refreshBootstrap = useCallback(async () => {
    const [cartData, pickupData, ordersData, mcpData] = await Promise.all([
      api.getCart(),
      api.getPickupConfig(),
      api.listOrders(),
      api.getMcpStatus(false)
    ]);
    setCart(cartData);
    setPickupConfig(pickupData);
    setOrders(ordersData.orders);
    if (ordersData.orders.length > 0 && !activeOrderId) {
      setActiveOrderId(ordersData.orders[0].orderId);
    }
    setMcpStatus(mcpData);
  }, [activeOrderId]);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  useEffect(() => {
    const onHashChange = () => {
      const next = getInitialRoute();
      setRoute(next);
    };
    const onMcpMessage = (ev: MessageEvent) => {
      if (ev.data && typeof ev.data === 'object' && ev.data.type === 'foodieminds-mcp-connected') {
        void refreshMcpStatus();
        showToast(ev.data.ok ? 'Swiggy MCP connected!' : 'Swiggy OAuth cancelled or failed.');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('message', onMcpMessage);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('message', onMcpMessage);
    };
  }, [refreshMcpStatus, showToast]);

  const navigate = useCallback((nextRoute: ScreenRoute) => {
    setRoute(nextRoute);
    if (window.location.hash !== `#${nextRoute}`) {
      window.history.replaceState(null, '', `#${nextRoute}`);
    }
    window.scrollTo(0, 0);
  }, []);

  const handleExploreWithFilter = useCallback(
    (opts: { search?: string; category?: string }) => {
      if (opts.search !== undefined) setSearchQuery(opts.search);
      if (opts.category !== undefined) setExploreCategory(opts.category);
      navigate('explore');
    },
    [navigate]
  );

  const handleAddToCart = async (item: MenuItemRecord): Promise<void> => {
    if (item.source === 'swiggy_mcp') {
      showToast('Live Swiggy items are read-only in demo campus pickup.', 'error');
      return;
    }
    const alreadyInCart = Boolean(cart?.items.some((ci) => ci.itemId === item.id));
    try {
      const updated = await api.addToCart(item.id, 1);
      setCart(updated);
      showToast(
        alreadyInCart ? `${item.name} quantity updated!` : `${item.name} added to cart!`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add item', 'error');
    }
  };

  const handleUpdateQty = async (itemId: number, quantity: number) => {
    const updated = await api.setCartQuantity(itemId, quantity);
    setCart(updated);
  };

  const handleRemoveItem = async (itemId: number) => {
    const updated = await api.removeCartItem(itemId);
    setCart(updated);
  };

  const handleSelectPickupPoint = async (point: string) => {
    const updated = await api.setCartPickupPoint(point);
    setCart(updated);
  };

  const handleSaveLocation = async (input: CampusLocationInput) => {
    const updated = await api.updatePickupConfig({
      collegeName: input.collegeName,
      campusName: input.campusName,
      pickupLocation: input.pickupLocation,
      landmark: input.landmark,
      activeDefaultPoint: input.pickupLocation
    });
    const [updatedCart, ordersData] = await Promise.all([api.getCart(), api.listOrders()]);
    setPickupConfig(updated);
    setCart(updatedCart);
    setOrders(ordersData.orders);
    showToast(
      `Saved location: ${updated.campusName || updated.collegeName} (${updated.pickupLocation})`
    );
  };

  const handleCheckout = async () => {
    try {
      const order = await api.simulateCheckout(cart?.pickupPoint);
      setOrders((prev) => [order, ...prev]);
      setActiveOrderId(order.orderId);
      const emptyCart = await api.getCart();
      setCart(emptyCart);
      navigate('pickup');
      showToast(`Simulated Order ${order.orderId} confirmed`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Checkout failed');
    }
  };

  const handleAdvanceOrder = async (orderId: string) => {
    const updated = await api.advanceOrderStage(orderId);
    setOrders((prev) => prev.map((o) => (o.orderId === orderId ? updated : o)));
    showToast(`Order status: ${updated.statusLabel}`);
  };

  const handleVendorSimulate = async (
    orderId: string,
    action: 'reset' | 'accept_and_prepare' | 'mark_ready' | 'mark_completed'
  ) => {
    const updated = await api.vendorSimulateOrder(orderId, action);
    setOrders((prev) => prev.map((o) => (o.orderId === orderId ? updated : o)));
    showToast(`Vendor updated order: ${updated.statusLabel}`);
  };

  const activeOrder = orders.find((o) => o.orderId === activeOrderId) ?? orders[0] ?? null;

  return (
    <>
      <Header
        route={route}
        onNavigate={navigate}
        pickupConfig={pickupConfig}
        onOpenLocationModal={() => setLocationModalOpen(true)}
        cartCount={cart?.itemCount ?? 0}
        mcpStatus={mcpStatus}
        onOpenMcpModal={() => setMcpModalOpen(true)}
      />

      <main className="w">
        {route === 'home' && (
          <HomeScreen
            onNavigate={navigate}
            onExploreWithFilter={handleExploreWithFilter}
            onAddToCart={handleAddToCart}
            onOpenVendorMenu={setSelectedVendor}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
          />
        )}

        {route === 'explore' && (
          <ExploreScreen
            initialSearch={searchQuery}
            initialCategory={exploreCategory}
            onSyncFilter={(s, c) => {
              setSearchQuery(s);
              setExploreCategory(c);
            }}
            onAddToCart={handleAddToCart}
            mcpStatus={mcpStatus}
            onOpenMcpModal={() => setMcpModalOpen(true)}
            onOpenVendorMenu={setSelectedVendor}
          />
        )}

        {route === 'meals' && (
          <SmartMealsScreen onAddToCart={handleAddToCart} />
        )}

        {route === 'ai' && (
          <AiFinderScreen
            onAddToCart={handleAddToCart}
            mcpStatus={mcpStatus}
          />
        )}

        {route === 'cart' && (
          <CartScreen
            cart={cart}
            pickupConfig={pickupConfig}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onSelectPickupPoint={handleSelectPickupPoint}
            onOpenLocationModal={() => setLocationModalOpen(true)}
            onCheckout={handleCheckout}
            onNavigate={navigate}
          />
        )}

        {route === 'pickup' && (
          <CampusPickupScreen
            order={activeOrder}
            pickupConfig={pickupConfig}
            onOpenLocationModal={() => setLocationModalOpen(true)}
            onVendorSimulate={handleVendorSimulate}
            onNavigate={navigate}
          />
        )}

        {route === 'track' && (
          <OrderTrackingScreen
            orders={orders}
            activeOrder={activeOrder}
            onSelectOrder={setActiveOrderId}
            onAdvanceStage={handleAdvanceOrder}
            onVendorSimulate={handleVendorSimulate}
            mcpStatus={mcpStatus}
            onNavigate={navigate}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />
      <MobileNav route={route} onNavigate={navigate} />

      {selectedVendor && (
        <VendorMenuModal
          vendor={selectedVendor}
          onClose={() => setSelectedVendor(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {mcpModalOpen && (
        <McpConnectModal
          status={mcpStatus}
          onClose={() => setMcpModalOpen(false)}
          onRefreshStatus={refreshMcpStatus}
        />
      )}

      {locationModalOpen && (
        <CampusLocationModal
          pickupConfig={pickupConfig}
          onClose={() => setLocationModalOpen(false)}
          onSaveLocation={handleSaveLocation}
        />
      )}

      {toast && (
        <div
          key={toast.id}
          className={`toast ${toast.leaving ? 'leaving' : ''}`.trim()}
          role="status"
          aria-live="polite"
        >
          <span className={`toast-icon ${toast.variant === 'error' ? 'error' : ''}`.trim()} aria-hidden="true">
            {toast.variant === 'error' ? (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            )}
          </span>
          <span>{toast.text}</span>
        </div>
      )}
    </>
  );
}
export default App;
