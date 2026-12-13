import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const testDbPath = path.resolve('./data/test-foodieminds.sqlite');
try {
  fs.rmSync(testDbPath, { force: true });
} catch {
  // Ignore if not present
}
process.env.SQLITE_DB_PATH = testDbPath;

const { createApp } = await import('../server/dist/index.js');

const app = createApp();
const server = http.createServer(app);

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;
const sessionId = 'test-session-' + Date.now();

async function api(path, init = {}) {
  const headers = {
    'x-session-id': sessionId,
    'Content-Type': 'application/json',
    ...(init.headers || {})
  };
  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  return { status: res.status, body };
}

try {
  console.log('1. Checking health & honest MCP status...');
  const health = await api('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.ok, true);

  const mcpStatus = await api('/api/mcp/status');
  assert.equal(mcpStatus.status, 200);
  assert.equal(mcpStatus.body.status, 'not_connected');
  assert.equal(mcpStatus.body.badgeLabel, 'MCP Not Connected');
  assert.equal(mcpStatus.body.orderPlacementEnabled, false);

  console.log('2. Testing vendor discovery, filters & menu...');
  const allVendors = await api('/api/vendors');
  assert.equal(allVendors.status, 200);
  assert.equal(allVendors.body.sourceLabel, 'Demo Vendor Data');
  assert.equal(allVendors.body.vendors.length, 4);

  const vegVendors = await api('/api/vendors?vegOnly=1');
  assert.equal(vegVendors.body.vendors.every((v) => v.isVeg), true);
  assert.equal(vegVendors.body.vendors.length, 3);

  const vendorMenu = await api('/api/vendors/0/menu');
  assert.equal(vendorMenu.status, 200);
  assert.ok(vendorMenu.body.items.length >= 3);

  console.log('3. Testing Smart Budget Meals filters...');
  const tier1 = await api('/api/meals/budget?tier=1');
  assert.ok(tier1.body.items.length > 0);
  assert.equal(tier1.body.items.every((i) => i.price < 50), true);

  const tier2 = await api('/api/meals/budget?tier=2');
  assert.ok(tier2.body.items.length > 0);
  assert.equal(tier2.body.items.every((i) => i.price >= 50 && i.price <= 100), true);

  const tier3 = await api('/api/meals/budget?tier=3');
  assert.ok(tier3.body.items.length > 0);
  assert.equal(tier3.body.items.every((i) => i.price > 100 && i.price <= 150), true);

  console.log('4. Testing AI Smart Meal Finder rules engine...');
  const ai = await api('/api/ai/recommend', {
    method: 'POST',
    body: JSON.stringify({ budget: 100, maxPrepTime: 20, dietary: 'Vegetarian' })
  });
  assert.equal(ai.status, 200);
  assert.equal(ai.body.engine, 'rules_based');
  assert.ok(ai.body.recommendations.length > 0);
  for (const r of ai.body.recommendations) {
    assert.ok(r.item.price <= 100);
    assert.ok(r.item.prepMinutes <= 20);
    assert.equal(r.item.isVeg, true);
  }

  console.log('5. Testing Cart persistence & total math...');
  await api('/api/cart/items', { method: 'POST', body: JSON.stringify({ itemId: 3, delta: 2 }) }); // 2 * 80 = 160
  const cartAfterAdd = await api('/api/cart/items', {
    method: 'POST',
    body: JSON.stringify({ itemId: 7, delta: 1 })
  }); // + 15 = 175 + 5 pkg = 180
  assert.equal(cartAfterAdd.body.itemCount, 3);
  assert.equal(cartAfterAdd.body.subtotal, 175);
  assert.equal(cartAfterAdd.body.packagingFee, 5);
  assert.equal(cartAfterAdd.body.grandTotal, 180);

  console.log('6. Testing Pilot Campus Pickup config, validation, Simulated Checkout & Tracking...');
  const initialPickup = await api('/api/pickup/config');
  assert.equal(initialPickup.body.isConfigured, false);

  const invalidPickup = await api('/api/pickup/config', {
    method: 'PUT',
    body: JSON.stringify({ collegeName: '', pickupLocation: 'Gate No. 2' })
  });
  assert.equal(invalidPickup.status, 400);

  const unconfiguredCheckout = await api('/api/checkout/simulate', { method: 'POST', body: '{}' });
  assert.equal(unconfiguredCheckout.status, 400);

  const savedPickup = await api('/api/pickup/config', {
    method: 'PUT',
    body: JSON.stringify({
      collegeName: 'ABC College of Engineering',
      campusName: 'North Campus',
      pickupLocation: 'Gate No. 2',
      landmark: 'Near Central Library'
    })
  });
  assert.equal(savedPickup.status, 200);
  assert.equal(savedPickup.body.isConfigured, true);
  assert.equal(savedPickup.body.collegeName, 'ABC College of Engineering');
  assert.equal(savedPickup.body.campusName, 'North Campus');
  assert.equal(savedPickup.body.pickupLocation, 'Gate No. 2');
  assert.equal(savedPickup.body.landmark, 'Near Central Library');

  const cartPickup = await api('/api/cart/pickup', {
    method: 'PATCH',
    body: JSON.stringify({ pickupPoint: 'Gate No. 2' })
  });
  assert.equal(cartPickup.body.pickupPoint, 'Gate No. 2');
  assert.equal(cartPickup.body.itemCount, 3); // Cart items preserved!

  const checkout = await api('/api/checkout/simulate', {
    method: 'POST',
    body: JSON.stringify({ pickupPoint: 'Gate No. 2' })
  });
  assert.equal(checkout.status, 201);
  assert.equal(checkout.body.isSimulated, true);
  assert.equal(checkout.body.collegeName, 'ABC College of Engineering');
  assert.equal(checkout.body.campusName, 'North Campus');
  assert.equal(checkout.body.pickupPoint, 'Gate No. 2');
  assert.equal(checkout.body.landmark, 'Near Central Library');
  assert.equal(checkout.body.stage, 0);
  assert.equal(checkout.body.statusLabel, 'Order Confirmed');
  const orderId = checkout.body.orderId;

  const prep = await api(`/api/orders/${orderId}/vendor-simulate`, {
    method: 'POST',
    body: JSON.stringify({ action: 'accept_and_prepare' })
  });
  assert.equal(prep.body.stage, 1);
  assert.equal(prep.body.statusLabel, 'Preparing');

  const ready = await api(`/api/orders/${orderId}/vendor-simulate`, {
    method: 'POST',
    body: JSON.stringify({ action: 'mark_ready' })
  });
  assert.equal(ready.body.stage, 2);
  assert.equal(ready.body.statusLabel, 'Ready for Pickup');

  const done = await api(`/api/orders/${orderId}/advance`, { method: 'POST' });
  assert.equal(done.body.stage, 3);
  assert.equal(done.body.statusLabel, 'Completed');

  // Verify editing location preserves existing orders and updates their location display
  const updatedPickup = await api('/api/pickup/config', {
    method: 'PUT',
    body: JSON.stringify({
      collegeName: 'ABC College of Engineering',
      campusName: 'South Campus',
      pickupLocation: 'Hostel Block Gate',
      landmark: 'Opposite Canteen'
    })
  });
  assert.equal(updatedPickup.status, 200);
  const refreshedOrder = await api(`/api/orders/${orderId}`);
  assert.equal(refreshedOrder.status, 200);
  assert.equal(refreshedOrder.body.campusName, 'South Campus');
  assert.equal(refreshedOrder.body.pickupPoint, 'Hostel Block Gate');
  assert.equal(refreshedOrder.body.landmark, 'Opposite Canteen');

  console.log('7. Testing graceful unauthenticated Swiggy MCP guardrail...');
  const liveAttempt = await api('/api/swiggy/restaurants?search=biryani');
  assert.equal(liveAttempt.status, 400);
  assert.equal(liveAttempt.body.sourceLabel, 'MCP Not Connected');

  console.log('8. Verifying production frontend HTML serves cleanly...');
  const rootRes = await fetch(`${baseUrl}/`);
  const html = await rootRes.text();
  assert.equal(rootRes.status, 200);
  assert.ok(html.includes('<div id="root"></div>'));

  console.log('ALL API & INTEGRATION CHECKS PASSED!');
} finally {
  await new Promise((resolve) => server.close(resolve));
}
