import type {
  CartState,
  DemoOrder,
  McpStatusResponse,
  MenuItemRecord,
  PickupConfig,
  RecommendationResponse,
  VendorRecord
} from '../types/api';

function getSessionId(): string {
  const key = 'foodieminds_session_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = 'fm-' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(key, id);
  }
  return id;
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  headers.set('x-session-id', getSessionId());
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    const errMsg =
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  getMcpStatus(refresh = false) {
    return request<McpStatusResponse>(`/api/mcp/status${refresh ? '?refresh=1' : ''}`);
  },
  startMcpOAuth() {
    return request<{
      ok: boolean;
      alreadyConnected: boolean;
      authorizationUrl?: string;
      status: McpStatusResponse;
      error?: string;
    }>('/api/mcp/oauth/start', { method: 'POST' });
  },
  disconnectMcp() {
    return request<{ ok: boolean; status: McpStatusResponse }>('/api/mcp/disconnect', {
      method: 'POST'
    });
  },
  getVendors(params: {
    search?: string;
    vegOnly?: boolean;
    fastOnly?: boolean;
    category?: string;
    sortBy?: 'price_asc' | 'prep_asc' | '';
  } = {}) {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.vegOnly) qs.set('vegOnly', '1');
    if (params.fastOnly) qs.set('fastOnly', '1');
    if (params.category) qs.set('category', params.category);
    if (params.sortBy) qs.set('sortBy', params.sortBy);
    return request<{ source: string; sourceLabel: string; vendors: VendorRecord[] }>(
      `/api/vendors?${qs.toString()}`
    );
  },
  getVendorMenu(vendorId: number) {
    return request<{
      source: string;
      sourceLabel: string;
      vendor: VendorRecord;
      items: MenuItemRecord[];
    }>(`/api/vendors/${vendorId}/menu`);
  },
  getMenu(params: { search?: string; vegOnly?: boolean; category?: string } = {}) {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.vegOnly) qs.set('vegOnly', '1');
    if (params.category) qs.set('category', params.category);
    return request<{ source: string; sourceLabel: string; items: MenuItemRecord[] }>(
      `/api/menu?${qs.toString()}`
    );
  },
  searchSwiggyRestaurants(search = '') {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    return request<{
      ok: boolean;
      restaurants: VendorRecord[];
      sourceLabel: string;
      error?: string;
    }>(`/api/swiggy/restaurants?${qs.toString()}`);
  },
  getSwiggyRestaurantMenu(externalId: string, restaurantName?: string) {
    const qs = new URLSearchParams();
    if (restaurantName) qs.set('restaurantName', restaurantName);
    return request<{
      source: string;
      sourceLabel: string;
      items: MenuItemRecord[];
      error?: string;
    }>(`/api/swiggy/restaurants/${encodeURIComponent(externalId)}/menu?${qs.toString()}`);
  },
  getBudgetMeals(tier: 0 | 1 | 2 | 3, vegOnly = false) {
    const qs = new URLSearchParams({ tier: String(tier) });
    if (vegOnly) qs.set('vegOnly', '1');
    return request<{ source: string; sourceLabel: string; tier: number; items: MenuItemRecord[] }>(
      `/api/meals/budget?${qs.toString()}`
    );
  },
  recommendMeals(input: {
    budget: number;
    maxPrepTime: number;
    dietary: 'Vegetarian' | 'Non-Vegetarian' | 'Any';
    category?: string;
    includeLiveMcp?: boolean;
  }) {
    return request<RecommendationResponse>('/api/ai/recommend', {
      method: 'POST',
      body: JSON.stringify(input)
    });
  },
  getCart() {
    return request<CartState>('/api/cart');
  },
  addToCart(itemId: number, delta = 1) {
    return request<CartState>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ itemId, delta })
    });
  },
  setCartQuantity(itemId: number, quantity: number) {
    return request<CartState>(`/api/cart/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity })
    });
  },
  removeCartItem(itemId: number) {
    return request<CartState>(`/api/cart/items/${itemId}`, { method: 'DELETE' });
  },
  setCartPickupPoint(pickupPoint: string) {
    return request<CartState>('/api/cart/pickup', {
      method: 'PATCH',
      body: JSON.stringify({ pickupPoint })
    });
  },
  getPickupConfig() {
    return request<PickupConfig>('/api/pickup/config');
  },
  updatePickupConfig(input: {
    collegeName: string;
    campusName?: string;
    pickupLocation: string;
    landmark?: string;
    pickupPoints?: string[];
    activeDefaultPoint?: string;
  }) {
    return request<PickupConfig>('/api/pickup/config', {
      method: 'PUT',
      body: JSON.stringify(input)
    });
  },
  simulateCheckout(pickupPoint?: string) {
    return request<DemoOrder>('/api/checkout/simulate', {
      method: 'POST',
      body: JSON.stringify({ pickupPoint })
    });
  },
  listOrders() {
    return request<{ isSimulated: boolean; sourceLabel: string; orders: DemoOrder[] }>(
      '/api/orders'
    );
  },
  advanceOrderStage(orderId: string) {
    return request<DemoOrder>(`/api/orders/${encodeURIComponent(orderId)}/advance`, {
      method: 'POST'
    });
  },
  vendorSimulateOrder(
    orderId: string,
    action: 'reset' | 'accept_and_prepare' | 'mark_ready' | 'mark_completed'
  ) {
    return request<DemoOrder>(`/api/orders/${encodeURIComponent(orderId)}/vendor-simulate`, {
      method: 'POST',
      body: JSON.stringify({ action })
    });
  }
};
