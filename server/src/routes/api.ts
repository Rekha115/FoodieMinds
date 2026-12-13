import { Router, type Request, type Response } from 'express';
import { env } from '../config/env.js';
import { cartService } from '../services/cartService.js';
import { mcpService } from '../services/mcpService.js';
import { menuService } from '../services/menuService.js';
import { orderService } from '../services/orderService.js';
import { pickupService } from '../services/pickupService.js';
import { recommendationService } from '../services/recommendationService.js';
import { restaurantService } from '../services/restaurantService.js';
import { trackingService, type VendorSimulationAction } from '../services/trackingService.js';

export const apiRouter = Router();

function getSessionId(req: Request): string {
  const header = req.header('x-session-id');
  if (header && header.trim()) {
    return header.trim().slice(0, 64);
  }
  return 'default';
}

apiRouter.get('/health', async (_req: Request, res: Response) => {
  const mcp = await mcpService.getStatus(false);
  res.json({
    ok: true,
    service: 'FoodieMinds API',
    mcpStatus: mcp.status,
    mcpBadge: mcp.badgeLabel
  });
});

// ========================
// Swiggy MCP & OAuth 2.1 Routes
// ========================
apiRouter.get('/mcp/status', async (req: Request, res: Response) => {
  const refresh = req.query.refresh === '1';
  const status = await mcpService.getStatus(refresh);
  res.json(status);
});

apiRouter.post('/mcp/oauth/start', async (_req: Request, res: Response) => {
  const result = await mcpService.startOAuthFlow();
  if (result.error) {
    res.status(502).json({
      ok: false,
      error: result.error,
      status: await mcpService.getStatus(false)
    });
    return;
  }
  res.json({
    ok: true,
    ...result,
    status: await mcpService.getStatus(false)
  });
});

apiRouter.get('/mcp/oauth/callback', async (req: Request, res: Response) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : undefined;
  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

  if (oauthError) {
    res.status(400).send(renderOAuthResultPage(false, `Swiggy authorization declined: ${oauthError}`));
    return;
  }

  if (!code) {
    res.status(400).send(renderOAuthResultPage(false, 'Missing OAuth authorization code.'));
    return;
  }

  const done = await mcpService.completeOAuthCallback(code, state);
  if (!done.ok) {
    res.status(500).send(renderOAuthResultPage(false, done.error || 'OAuth exchange failed'));
    return;
  }

  res.send(renderOAuthResultPage(true, 'Swiggy Food MCP connected via OAuth 2.1 PKCE!'));
});

apiRouter.post('/mcp/disconnect', async (_req: Request, res: Response) => {
  await mcpService.disconnect();
  res.json({ ok: true, status: await mcpService.getStatus(false) });
});

apiRouter.get('/mcp/tools', async (_req: Request, res: Response) => {
  const status = await mcpService.getStatus(false);
  res.json({
    status: status.status,
    badgeLabel: status.badgeLabel,
    tools: status.discoveredTools
  });
});

apiRouter.get('/mcp/addresses', async (_req: Request, res: Response) => {
  const result = await restaurantService.getLiveSwiggyAddresses();
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

// ========================
// Discovery & Menus (Demo vs Live MCP Strictly Separated)
// ========================
apiRouter.get('/vendors', (req: Request, res: Response) => {
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const vegOnly = req.query.vegOnly === '1' || req.query.vegOnly === 'true';
  const fastOnly = req.query.fastOnly === '1' || req.query.fastOnly === 'true';
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const rawSort = typeof req.query.sortBy === 'string' ? req.query.sortBy : '';
  const sortBy = rawSort === 'price_asc' || rawSort === 'prep_asc' ? rawSort : '';

  const vendors = restaurantService.getDemoVendors({ search, vegOnly, fastOnly, category, sortBy });
  res.json({
    source: 'demo_campus',
    sourceLabel: 'Demo Vendor Data',
    vendors
  });
});

apiRouter.get('/vendors/:id/menu', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const vendor = restaurantService.getDemoVendorById(id);
  if (!vendor) {
    res.status(404).json({ error: 'Demo vendor not found' });
    return;
  }
  const items = menuService.getDemoMenuByVendorId(id);
  res.json({
    source: 'demo_campus',
    sourceLabel: 'Demo Vendor Data',
    vendor,
    items
  });
});

apiRouter.get('/menu', (req: Request, res: Response) => {
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const vegOnly = req.query.vegOnly === '1' || req.query.vegOnly === 'true';
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const vendorId = req.query.vendorId !== undefined ? Number(req.query.vendorId) : undefined;
  const maxPrepMinutes = req.query.maxPrep !== undefined ? Number(req.query.maxPrep) : undefined;
  const rawSort = typeof req.query.sortBy === 'string' ? req.query.sortBy : '';
  const sortBy = rawSort === 'price_asc' || rawSort === 'prep_asc' ? rawSort : '';

  const items = menuService.getDemoMenuItems({
    search,
    vegOnly,
    category,
    vendorId: Number.isNaN(vendorId) ? undefined : vendorId,
    maxPrepMinutes: Number.isNaN(maxPrepMinutes) ? undefined : maxPrepMinutes,
    sortBy
  });

  res.json({
    source: 'demo_campus',
    sourceLabel: 'Demo Vendor Data',
    items
  });
});

apiRouter.get('/swiggy/restaurants', async (req: Request, res: Response) => {
  const query = typeof req.query.search === 'string' ? req.query.search : '';
  const addressId = typeof req.query.addressId === 'string' ? req.query.addressId : undefined;
  const latitude = req.query.latitude !== undefined ? Number(req.query.latitude) : undefined;
  const longitude = req.query.longitude !== undefined ? Number(req.query.longitude) : undefined;

  const result = await restaurantService.searchLiveSwiggyRestaurants({
    query,
    addressId,
    latitude: Number.isNaN(latitude) ? undefined : latitude,
    longitude: Number.isNaN(longitude) ? undefined : longitude
  });

  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

apiRouter.get('/swiggy/restaurants/:externalId/menu', async (req: Request, res: Response) => {
  const restaurantId = String(req.params.externalId || '');
  const addressId = typeof req.query.addressId === 'string' ? req.query.addressId : undefined;
  const restaurantName =
    typeof req.query.restaurantName === 'string' ? req.query.restaurantName : undefined;

  const result = await menuService.fetchLiveSwiggyRestaurantMenu({
    restaurantId,
    addressId,
    restaurantName
  });

  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json({
    source: 'swiggy_mcp',
    sourceLabel: 'Live MCP Data',
    items: result.items
  });
});

apiRouter.get('/swiggy/search', async (req: Request, res: Response) => {
  const query = typeof req.query.search === 'string' ? req.query.search : '';
  const addressId = typeof req.query.addressId === 'string' ? req.query.addressId : undefined;
  if (!query.trim()) {
    res.status(400).json({ ok: false, items: [], error: 'Search query is required' });
    return;
  }
  const result = await menuService.searchLiveSwiggyMenu({ query, addressId });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json({
    source: 'swiggy_mcp',
    sourceLabel: 'Live MCP Data',
    items: result.items
  });
});

// ========================
// Smart Budget Meals (Screen 3)
// ========================
apiRouter.get('/meals/budget', (req: Request, res: Response) => {
  const rawTier = Number(req.query.tier || 0);
  const tier = ([0, 1, 2, 3].includes(rawTier) ? rawTier : 0) as 0 | 1 | 2 | 3;
  const vegOnly = req.query.vegOnly === '1' || req.query.vegOnly === 'true';

  const items = menuService.getDemoMenuItems({ budgetTier: tier, vegOnly });
  res.json({
    source: 'demo_campus',
    sourceLabel: 'Demo Vendor Data',
    tier,
    items
  });
});

// ========================
// AI Smart Meal Finder (Screen 4)
// ========================
apiRouter.post('/ai/recommend', async (req: Request, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const dietary =
    body.dietary === 'Vegetarian' || body.dietary === 'Non-Vegetarian' || body.dietary === 'Any'
      ? body.dietary
      : 'Vegetarian';

  const result = await recommendationService.recommendMeals({
    budget: Number(body.budget) || 100,
    maxPrepTime: Number(body.maxPrepTime) || 20,
    dietary,
    category: typeof body.category === 'string' ? body.category : '',
    includeLiveMcp: Boolean(body.includeLiveMcp)
  });

  res.json(result);
});

// ========================
// Cart & Pickup Config (Screens 5 & 6)
// ========================
apiRouter.get('/cart', (req: Request, res: Response) => {
  const cart = cartService.getCart(getSessionId(req));
  res.json(cart);
});

apiRouter.post('/cart/items', (req: Request, res: Response) => {
  try {
    const itemId = Number(req.body?.itemId);
    const delta = req.body?.delta !== undefined ? Number(req.body.delta) : 1;
    const cart = cartService.addItem(getSessionId(req), itemId, delta);
    res.json(cart);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to add item' });
  }
});

apiRouter.patch('/cart/items/:itemId', (req: Request, res: Response) => {
  const itemId = Number(req.params.itemId);
  const quantity = Number(req.body?.quantity);
  if (Number.isNaN(itemId) || Number.isNaN(quantity)) {
    res.status(400).json({ error: 'Invalid itemId or quantity' });
    return;
  }
  const cart = cartService.setItemQuantity(getSessionId(req), itemId, quantity);
  res.json(cart);
});

apiRouter.delete('/cart/items/:itemId', (req: Request, res: Response) => {
  const itemId = Number(req.params.itemId);
  const cart = cartService.removeItem(getSessionId(req), itemId);
  res.json(cart);
});

apiRouter.delete('/cart', (req: Request, res: Response) => {
  const cart = cartService.clearCart(getSessionId(req));
  res.json(cart);
});

apiRouter.patch('/cart/pickup', (req: Request, res: Response) => {
  try {
    const pickupPoint = String(req.body?.pickupPoint || '');
    const cart = cartService.setPickupPoint(getSessionId(req), pickupPoint);
    res.json(cart);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid pickup point' });
  }
});

apiRouter.get('/pickup/config', (_req: Request, res: Response) => {
  res.json(pickupService.getConfig());
});

apiRouter.put('/pickup/config', (req: Request, res: Response) => {
  try {
    const updated = pickupService.updateConfig({
      collegeName: typeof req.body?.collegeName === 'string' ? req.body.collegeName : '',
      campusName: typeof req.body?.campusName === 'string' ? req.body.campusName : '',
      pickupLocation:
        typeof req.body?.pickupLocation === 'string' ? req.body.pickupLocation : '',
      landmark: typeof req.body?.landmark === 'string' ? req.body.landmark : '',
      pickupPoints: Array.isArray(req.body?.pickupPoints) ? req.body.pickupPoints : undefined,
      activeDefaultPoint:
        typeof req.body?.activeDefaultPoint === 'string' ? req.body.activeDefaultPoint : undefined
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid pickup location' });
  }
});

// ========================
// Simulated Checkout & Order Tracking (Screens 6 & 7)
// ========================
apiRouter.post('/checkout/simulate', (req: Request, res: Response) => {
  try {
    const pickupPoint = typeof req.body?.pickupPoint === 'string' ? req.body.pickupPoint : undefined;
    const order = orderService.createSimulatedOrder(getSessionId(req), pickupPoint);
    res.status(201).json(order);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Checkout failed' });
  }
});

apiRouter.get('/orders', (req: Request, res: Response) => {
  const orders = trackingService.listDemoOrders(getSessionId(req));
  res.json({
    isSimulated: true,
    sourceLabel: 'Simulated Campus Tracking',
    orders
  });
});

apiRouter.get('/orders/:orderId', (req: Request, res: Response) => {
  const order = trackingService.getDemoOrder(String(req.params.orderId));
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  res.json(order);
});

apiRouter.post('/orders/:orderId/advance', (req: Request, res: Response) => {
  try {
    const order = trackingService.advanceStage(String(req.params.orderId));
    res.json(order);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Order not found' });
  }
});

apiRouter.post('/orders/:orderId/vendor-simulate', (req: Request, res: Response) => {
  const action = String(req.body?.action || '') as VendorSimulationAction;
  const allowed: VendorSimulationAction[] = [
    'reset',
    'accept_and_prepare',
    'mark_ready',
    'mark_completed'
  ];
  if (!allowed.includes(action)) {
    res.status(400).json({ error: 'Unsupported vendor simulation action' });
    return;
  }

  try {
    const order = trackingService.applyVendorAction(String(req.params.orderId), action);
    res.json(order);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Order not found' });
  }
});

apiRouter.get('/swiggy/orders/track', async (req: Request, res: Response) => {
  const orderId = typeof req.query.orderId === 'string' ? req.query.orderId : undefined;
  const result = await trackingService.trackLiveSwiggyOrder(orderId);
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json({ source: 'swiggy_mcp', sourceLabel: 'Live MCP Data', ...result });
});

function renderOAuthResultPage(ok: boolean, message: string): string {
  const safeMsg = message.replace(/[<>]/g, '');
  const redirectTarget = `${env.clientUrl}/#explore`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>FoodieMinds – Swiggy MCP OAuth</title>
  <style>
    body{font-family:Arial,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#fff7f2;color:#171a1f}
    .box{max-width:440px;background:#fff;border:1px solid #ededee;border-radius:18px;padding:28px;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.07)}
    h1{font-size:22px;margin:0 0 10px;color:${ok ? '#168b55' : '#c62828'}}
    p{font-size:14px;color:#555;line-height:1.5}
    a{display:inline-block;margin-top:16px;padding:10px 18px;border-radius:9px;background:#ff5200;color:#fff;text-decoration:none;font-weight:700}
  </style>
</head>
<body>
  <div class="box">
    <h1>${ok ? 'Connected to Swiggy MCP' : 'Connection Incomplete'}</h1>
    <p>${safeMsg}</p>
    <a href="${redirectTarget}">Return to FoodieMinds</a>
  </div>
  <script>
    try {
      if (window.opener) {
        window.opener.postMessage({ type: 'foodieminds-mcp-connected', ok: ${ok ? 'true' : 'false'}, message: ${JSON.stringify(safeMsg)} }, '*');
      }
    } catch (e) {}
  </script>
</body>
</html>`;
}
