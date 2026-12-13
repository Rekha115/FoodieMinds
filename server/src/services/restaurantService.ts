import { getDb } from '../db/database.js';
import type { VendorRecord } from '../types/domain.js';
import { mcpService } from './mcpService.js';

interface VendorRow {
  id: number;
  name: string;
  cuisine: string;
  price_range: string;
  min_price: number;
  max_price: number;
  prep_time_range: string;
  min_prep_minutes: number;
  max_prep_minutes: number;
  is_veg: number;
  is_available: number;
  rating: number | null;
  pickup_location: string;
  image_key: string;
}

export interface VendorFilterOptions {
  search?: string;
  vegOnly?: boolean;
  category?: string;
  fastOnly?: boolean;
  sortBy?: 'price_asc' | 'prep_asc' | '';
}

function mapDemoVendor(row: VendorRow, menuPreview: string[]): VendorRecord {
  return {
    id: row.id,
    name: row.name,
    cuisine: row.cuisine,
    priceRange: row.price_range,
    minPrice: row.min_price,
    maxPrice: row.max_price,
    prepTimeRange: row.prep_time_range,
    minPrepMinutes: row.min_prep_minutes,
    maxPrepMinutes: row.max_prep_minutes,
    isVeg: row.is_veg === 1,
    isAvailable: row.is_available === 1,
    rating: row.rating,
    pickupLocation: row.pickup_location,
    imageKey: row.image_key,
    source: 'demo_campus',
    sourceLabel: 'Demo Vendor Data',
    menuPreview
  };
}

export const restaurantService = {
  getDemoVendors(filters: VendorFilterOptions = {}): VendorRecord[] {
    const db = getDb();
    const vendorRows = db.prepare('SELECT * FROM vendors WHERE is_available = 1 ORDER BY id ASC').all() as unknown as VendorRow[];
    const menuRows = db
      .prepare('SELECT vendor_id, name, category, is_veg FROM menu_items WHERE is_available = 1 ORDER BY id ASC')
      .all() as Array<{ vendor_id: number; name: string; category: string; is_veg: number }>;

    const search = (filters.search || '').trim().toLowerCase();

    let list = vendorRows.filter((vendor) => {
      if (filters.vegOnly && vendor.is_veg !== 1) return false;
      if (filters.fastOnly && vendor.max_prep_minutes > 10) return false;

      const vendorItems = menuRows.filter((m) => m.vendor_id === vendor.id);
      if (filters.category) {
        const hasCategory = vendorItems.some(
          (m) => m.category.toLowerCase() === filters.category!.toLowerCase()
        );
        if (!hasCategory) return false;
      }

      if (search) {
        const matchesVendor =
          vendor.name.toLowerCase().includes(search) ||
          vendor.cuisine.toLowerCase().includes(search) ||
          vendor.pickup_location.toLowerCase().includes(search);
        const matchesItem = vendorItems.some((m) => m.name.toLowerCase().includes(search));
        if (!matchesVendor && !matchesItem) return false;
      }

      return true;
    });

    if (filters.sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.min_price - b.min_price);
    } else if (filters.sortBy === 'prep_asc') {
      list = [...list].sort((a, b) => a.max_prep_minutes - b.max_prep_minutes);
    }

    return list.map((vendor) => {
      const preview = menuRows
        .filter((m) => m.vendor_id === vendor.id)
        .slice(0, 2)
        .map((m) => m.name);
      return mapDemoVendor(vendor, preview);
    });
  },

  getDemoVendorById(id: number): VendorRecord | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM vendors WHERE id = ?').get(id) as unknown as VendorRow | undefined;
    if (!row) return null;
    const preview = (
      db
        .prepare('SELECT name FROM menu_items WHERE vendor_id = ? AND is_available = 1 ORDER BY id ASC LIMIT 3')
        .all(id) as Array<{ name: string }>
    ).map((r) => r.name);
    return mapDemoVendor(row, preview);
  },

  async getLiveSwiggyAddresses(): Promise<{ ok: boolean; addresses: unknown[]; error?: string }> {
    const res = await mcpService.callTool<Record<string, unknown>>('get_addresses', {});
    if (!res.ok) {
      return { ok: false, addresses: [], error: res.error };
    }

    const payload = res.data;
    const nested = (payload?.data as Record<string, unknown> | undefined) ?? payload;
    const rawList = Array.isArray(nested?.addresses)
      ? nested.addresses
      : Array.isArray(nested)
        ? nested
        : [];

    return { ok: true, addresses: rawList };
  },

  async searchLiveSwiggyRestaurants(params: {
    query?: string;
    addressId?: string;
    latitude?: number;
    longitude?: number;
  }): Promise<{
    ok: boolean;
    restaurants: VendorRecord[];
    sourceLabel: 'Live MCP Data' | 'MCP Not Connected';
    error?: string;
  }> {
    let addressId = params.addressId;

    if (!addressId && (params.latitude === undefined || params.longitude === undefined)) {
      const addrRes = await this.getLiveSwiggyAddresses();
      if (addrRes.ok && addrRes.addresses.length > 0) {
        const first = addrRes.addresses[0] as Record<string, unknown>;
        if (typeof first.id === 'string') {
          addressId = first.id;
        }
      }
    }

    const args: Record<string, unknown> = {
      query: params.query?.trim() || 'thali'
    };
    if (addressId) args.addressId = addressId;
    if (params.latitude !== undefined) args.latitude = params.latitude;
    if (params.longitude !== undefined) args.longitude = params.longitude;

    const res = await mcpService.callTool<Record<string, unknown>>('search_restaurants', args);
    if (!res.ok) {
      return {
        ok: false,
        restaurants: [],
        sourceLabel: 'MCP Not Connected',
        error: res.error
      };
    }

    const payload = res.data;
    const dataObj = (payload?.data as Record<string, unknown> | undefined) ?? payload;
    const rawRestaurants = Array.isArray(dataObj?.restaurants) ? dataObj.restaurants : [];

    const mapped: VendorRecord[] = rawRestaurants.map((raw: unknown, idx: number) => {
      const r = raw as Record<string, unknown>;
      const prepStr =
        typeof r.deliveryTimeRange === 'string'
          ? r.deliveryTimeRange
          : typeof r.slaString === 'string'
            ? r.slaString
            : typeof r.deliveryTimeMinutes === 'number'
              ? `${r.deliveryTimeMinutes} min`
              : 'Live ETA via Swiggy';
      const cuisines = Array.isArray(r.cuisines)
        ? r.cuisines.slice(0, 3).join(', ')
        : typeof r.cuisine === 'string'
          ? r.cuisine
          : 'Swiggy Partner';
      const costForTwo =
        typeof r.costForTwo === 'string'
          ? r.costForTwo
          : typeof r.costForTwoMessage === 'string'
            ? r.costForTwoMessage
            : 'See menu prices';
      const distancePart =
        typeof r.distanceKm === 'number'
          ? `${r.areaName ? r.areaName + ' · ' : ''}${r.distanceKm} km away`
          : typeof r.areaName === 'string'
            ? r.areaName
            : 'Swiggy Delivery Zone';

      return {
        id: 10000 + idx,
        externalId: String(r.id ?? idx),
        name: String(r.name ?? 'Swiggy Restaurant'),
        cuisine: cuisines,
        priceRange: costForTwo,
        minPrice: 0,
        maxPrice: 0,
        prepTimeRange: prepStr,
        minPrepMinutes: typeof r.deliveryTimeMinutes === 'number' ? r.deliveryTimeMinutes : 20,
        maxPrepMinutes: typeof r.deliveryTimeMinutes === 'number' ? r.deliveryTimeMinutes : 40,
        isVeg: Boolean(r.veg),
        isAvailable: r.availabilityStatus ? r.availabilityStatus === 'OPEN' : true,
        rating:
          typeof r.avgRating === 'number'
            ? r.avgRating
            : typeof r.rating === 'number'
              ? r.rating
              : null,
        pickupLocation: distancePart,
        imageKey: `v${idx % 4}`,
        imageUrl: typeof r.imageUrl === 'string' ? r.imageUrl : undefined,
        source: 'swiggy_mcp',
        sourceLabel: 'Live MCP Data',
        menuPreview: r.availabilityStatus ? [`Status: ${r.availabilityStatus}`] : []
      };
    });

    return {
      ok: true,
      restaurants: mapped,
      sourceLabel: 'Live MCP Data'
    };
  }
};
