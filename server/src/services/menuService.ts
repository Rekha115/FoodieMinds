import { getDb } from '../db/database.js';
import type { MenuItemRecord } from '../types/domain.js';
import { mcpService } from './mcpService.js';

interface MenuItemRow {
  id: number;
  vendor_id: number;
  vendor_name: string;
  name: string;
  price: number;
  prep_minutes: number;
  is_veg: number;
  is_available: number;
  category: string;
  description: string;
  image_key: string;
}

export interface MenuFilterOptions {
  search?: string;
  vegOnly?: boolean;
  category?: string;
  vendorId?: number;
  budgetTier?: 0 | 1 | 2 | 3;
  maxPrice?: number;
  maxPrepMinutes?: number;
  sortBy?: 'price_asc' | 'prep_asc' | '';
}

function mapDemoItem(row: MenuItemRow): MenuItemRecord {
  return {
    id: row.id,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name,
    name: row.name,
    price: row.price,
    prepMinutes: row.prep_minutes,
    isVeg: row.is_veg === 1,
    isAvailable: row.is_available === 1,
    category: row.category,
    description: row.description,
    imageKey: row.image_key,
    source: 'demo_campus',
    sourceLabel: 'Demo Vendor Data'
  };
}

export const menuService = {
  getDemoMenuItems(filters: MenuFilterOptions = {}): MenuItemRecord[] {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT m.*, v.name AS vendor_name
         FROM menu_items m
         JOIN vendors v ON v.id = m.vendor_id
         WHERE m.is_available = 1
         ORDER BY m.id ASC`
      )
      .all() as unknown as MenuItemRow[];

    const search = (filters.search || '').trim().toLowerCase();

    let items = rows.filter((item) => {
      if (filters.vendorId !== undefined && item.vendor_id !== filters.vendorId) return false;
      if (filters.vegOnly && item.is_veg !== 1) return false;
      if (filters.category && item.category.toLowerCase() !== filters.category.toLowerCase()) return false;
      if (filters.maxPrice !== undefined && item.price > filters.maxPrice) return false;
      if (filters.maxPrepMinutes !== undefined && item.prep_minutes > filters.maxPrepMinutes) return false;

      if (filters.budgetTier === 1 && !(item.price < 50)) return false;
      if (filters.budgetTier === 2 && !(item.price >= 50 && item.price <= 100)) return false;
      if (filters.budgetTier === 3 && !(item.price > 100 && item.price <= 150)) return false;

      if (search) {
        const hit =
          item.name.toLowerCase().includes(search) ||
          item.vendor_name.toLowerCase().includes(search) ||
          item.category.toLowerCase().includes(search) ||
          item.description.toLowerCase().includes(search);
        if (!hit) return false;
      }

      return true;
    });

    if (filters.sortBy === 'price_asc') {
      items = [...items].sort((a, b) => a.price - b.price);
    } else if (filters.sortBy === 'prep_asc') {
      items = [...items].sort((a, b) => a.prep_minutes - b.prep_minutes);
    }

    return items.map(mapDemoItem);
  },

  getDemoMenuByVendorId(vendorId: number): MenuItemRecord[] {
    return this.getDemoMenuItems({ vendorId });
  },

  getDemoItemById(itemId: number): MenuItemRecord | null {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT m.*, v.name AS vendor_name
         FROM menu_items m
         JOIN vendors v ON v.id = m.vendor_id
         WHERE m.id = ?`
      )
      .get(itemId) as unknown as MenuItemRow | undefined;

    return row ? mapDemoItem(row) : null;
  },

  async fetchLiveSwiggyRestaurantMenu(params: {
    restaurantId: string;
    addressId?: string;
    restaurantName?: string;
  }): Promise<{ ok: boolean; items: MenuItemRecord[]; error?: string }> {
    let addressId = params.addressId;
    if (!addressId) {
      const addrRes = await mcpService.callTool<Record<string, unknown>>('get_addresses', {});
      if (addrRes.ok) {
        const list =
          (addrRes.data?.addresses as Array<Record<string, unknown>> | undefined) ??
          ((addrRes.data?.data as Record<string, unknown> | undefined)?.addresses as
            | Array<Record<string, unknown>>
            | undefined) ??
          [];
        if (list[0] && typeof list[0].id === 'string') {
          addressId = list[0].id;
        }
      }
    }

    const args: Record<string, unknown> = { restaurantId: params.restaurantId };
    if (addressId) args.addressId = addressId;

    const res = await mcpService.callTool<Record<string, unknown>>('get_restaurant_menu', args);
    if (!res.ok) {
      return { ok: false, items: [], error: res.error };
    }

    const items = extractLiveItems(res.data, params.restaurantId, params.restaurantName || 'Swiggy Partner');
    return { ok: true, items };
  },

  async searchLiveSwiggyMenu(params: {
    query: string;
    addressId?: string;
  }): Promise<{ ok: boolean; items: MenuItemRecord[]; error?: string }> {
    const args: Record<string, unknown> = { query: params.query };
    if (params.addressId) args.addressId = params.addressId;

    const res = await mcpService.callTool<Record<string, unknown>>('search_menu', args);
    if (!res.ok) {
      return { ok: false, items: [], error: res.error };
    }

    const items = extractLiveItems(res.data, 'swiggy', 'Swiggy Partner');
    return { ok: true, items };
  }
};

function extractLiveItems(
  payload: Record<string, unknown>,
  restaurantId: string,
  fallbackVendorName: string
): MenuItemRecord[] {
  const root = (payload?.data as Record<string, unknown> | undefined) ?? payload;
  const rawCategories = Array.isArray(root?.categories) ? root.categories : [];
  const rawFlatItems = Array.isArray(root?.items)
    ? root.items
    : Array.isArray(root?.menuItems)
      ? root.menuItems
      : [];

  const collected: Array<{ raw: Record<string, unknown>; category: string }> = [];

  for (const cat of rawCategories) {
    const c = cat as Record<string, unknown>;
    const catName = String(c.title ?? c.name ?? 'Menu');
    const items = Array.isArray(c.items) ? c.items : [];
    for (const item of items) {
      collected.push({ raw: item as Record<string, unknown>, category: catName });
    }
    const subcats = Array.isArray(c.subcategories) ? c.subcategories : [];
    for (const sub of subcats) {
      const s = sub as Record<string, unknown>;
      const subName = String(s.title ?? s.name ?? catName);
      const subItems = Array.isArray(s.items) ? s.items : [];
      for (const item of subItems) {
        collected.push({ raw: item as Record<string, unknown>, category: subName });
      }
    }
  }

  for (const item of rawFlatItems) {
    const r = item as Record<string, unknown>;
    collected.push({
      raw: r,
      category: String(r.category ?? 'Meals')
    });
  }

  return collected.map(({ raw, category }, idx) => {
    const priceRaw =
      typeof raw.price === 'number'
        ? raw.price
        : typeof raw.defaultPrice === 'number'
          ? Math.round(raw.defaultPrice / 100)
          : 0;

    return {
      id: 20000 + idx,
      externalId: String(raw.id ?? raw.itemId ?? `${restaurantId}-${idx}`),
      vendorId: 10000,
      vendorName: String(raw.restaurantName ?? fallbackVendorName),
      name: String(raw.name ?? 'Menu Item'),
      price: priceRaw,
      prepMinutes: typeof raw.prepTime === 'number' ? raw.prepTime : 20,
      isVeg: raw.isVeg !== undefined ? Boolean(raw.isVeg) : true,
      isAvailable: raw.inStock !== undefined ? Boolean(raw.inStock) : true,
      category,
      description: String(raw.description ?? 'Live item retrieved from Swiggy MCP.'),
      imageKey: `m${(idx % 8) + 1}`,
      imageUrl: typeof raw.imageUrl === 'string' ? raw.imageUrl : undefined,
      source: 'swiggy_mcp',
      sourceLabel: 'Live MCP Data'
    };
  });
}
