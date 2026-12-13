export type DataSource = 'demo_campus' | 'swiggy_mcp';

export type OrderStage = 0 | 1 | 2 | 3;

export const ORDER_STAGE_LABELS: Record<OrderStage, string> = {
  0: 'Order Confirmed',
  1: 'Preparing',
  2: 'Ready for Pickup',
  3: 'Completed'
};

export interface VendorRecord {
  id: number;
  externalId?: string;
  name: string;
  cuisine: string;
  priceRange: string;
  minPrice: number;
  maxPrice: number;
  prepTimeRange: string;
  minPrepMinutes: number;
  maxPrepMinutes: number;
  isVeg: boolean;
  isAvailable: boolean;
  rating: number | null;
  pickupLocation: string;
  imageKey: string;
  imageUrl?: string;
  source: DataSource;
  sourceLabel: string;
  menuPreview?: string[];
}

export interface MenuItemRecord {
  id: number;
  externalId?: string;
  vendorId: number;
  vendorName: string;
  name: string;
  price: number;
  prepMinutes: number;
  isVeg: boolean;
  isAvailable: boolean;
  category: 'Meals' | 'Snacks' | 'Beverages' | 'Combos' | string;
  description: string;
  imageKey: string;
  imageUrl?: string;
  source: DataSource;
  sourceLabel: string;
}

export interface CartLineItem {
  itemId: number;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
  prepMinutes: number;
  isVeg: boolean;
  category: string;
  vendorId: number;
  vendorName: string;
  imageKey: string;
  source: DataSource;
}

export interface CartState {
  sessionId: string;
  vendorId: number | null;
  vendorName: string | null;
  vendorSourceLabel: string | null;
  items: CartLineItem[];
  itemCount: number;
  subtotal: number;
  packagingFee: number;
  feeDisclosure: string;
  grandTotal: number;
  pickupPoint: string;
}

export interface PickupConfig {
  isConfigured: boolean;
  collegeName: string;
  campusName: string;
  pickupLocation: string;
  landmark: string;
  pickupPoints: string[];
  activeDefaultPoint: string;
  isProposedFeature: true;
  disclaimer: string;
}

export interface DemoOrderItem {
  itemId: number;
  name: string;
  quantity: number;
  price: number;
  prepMinutes: number;
}

export interface DemoOrder {
  orderId: string;
  pickupToken: string;
  vendorId: number;
  vendorName: string;
  items: DemoOrderItem[];
  itemsSummary: string;
  subtotal: number;
  packagingFee: number;
  totalAmount: number;
  collegeName: string;
  campusName: string;
  pickupPoint: string;
  landmark: string;
  estimatedPrepMinutes: number;
  stage: OrderStage;
  statusLabel: string;
  isSimulated: true;
  isProposedPickup: true;
  source: 'demo_campus';
  createdAt: string;
  updatedAt: string;
}

export interface McpToolSchemaInfo {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export type McpConnectionStatus = 'connected' | 'not_connected' | 'error';

export interface McpStatusResponse {
  status: McpConnectionStatus;
  badgeLabel: 'Live MCP Data' | 'MCP Not Connected';
  endpoint: string;
  oauthBaseUrl: string;
  hasToken: boolean;
  tokenExpiresAt: string | null;
  orderPlacementEnabled: boolean;
  discoveredToolsCount: number;
  discoveredTools: McpToolSchemaInfo[];
  lastError: string | null;
}

export interface RecommendationRequest {
  budget: number;
  maxPrepTime: number;
  dietary: 'Vegetarian' | 'Non-Vegetarian' | 'Any';
  category?: string;
  includeLiveMcp?: boolean;
}

export interface MealRecommendationItem {
  item: MenuItemRecord;
  score: number;
  withinBudget: boolean;
  withinTime: boolean;
  explanation: string;
}

export interface RecommendationResponse {
  engine: 'rules_based' | 'llm_assisted';
  engineLabel: string;
  filtersApplied: RecommendationRequest;
  recommendations: MealRecommendationItem[];
  sourceNote: string;
}
