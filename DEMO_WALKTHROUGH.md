# FoodieMinds — 2–3 Minute Competition Demo Walkthrough

**Goal:** Show how FoodieMinds bridges Swiggy’s live Food MCP ecosystem with an affordable, campus-gate pickup experience for college students — while staying 100% honest about live MCP data vs. proposed campus pilot simulations and keeping real ordering/payments disabled.

---

### Before You Start (10 seconds)
Run the single-command demo launcher:
```bash
npm run dev
```
Wait for the terminal banner:
- **App URL:** `http://localhost:5173`
- **Swiggy MCP:** Displays either `Live MCP Data (20 tools discovered)` if OAuth is connected, or `MCP Not Connected` in clean Demo Mode.
- **Safety Guard:** `Real order placement & payments DISABLED`.

---

### Screen-by-Screen Live Script (2:30 – 3:00 Total)

#### 1. Screen 1 — Home / Campus Dashboard (`0:00 – 0:25`)
- **Point out branding & design:** Highlight the preserved FoodieMinds chef-hat logo, `#8B0000` wordmark, `MADE FOR CAMPUS LIFE` orange landing section, and transparent status badge in the top bar (`● Live MCP Data` or `○ Demo / MCP Off`).
- **Action:** Type `"Paratha"` in the landing search bar to show instant dish/vendor filtering on Home, then click **`Explore food →`** (or click **Nearby Food**).

#### 2. Screen 2 — Explore Nearby Food (`0:25 – 0:55`)
- **Show dual-source architecture:**
  - If connected via OAuth 2.1, click **`Query Live Swiggy MCP`** to show real Swiggy partner restaurants (`get_addresses` + `search_restaurants`) badged **`Live MCP Data`**, and click **`View Menu`** on one to display real Swiggy dishes (`get_restaurant_menu`).
  - Point out **`Local Campus Vendors`** right below (`Sharma Dhaba`, `Gate Snacks Corner`, `Tapri Chai Point`, `Rolls Junction`) explicitly badged **`Demo Vendor Data`**.
- **Action:** Toggle **`Vegetarian`**, **`Price: Low to High`**, and **`Prep Time: Fastest`**, open **`Sharma Dhaba`** → **`View Menu`**, and click **`+ Add`** on *Aloo Paratha Combo*.

#### 3. Screen 3 — Smart Budget Meals (`0:55 – 1:15`)
- **Show student affordability focus:** Click **`Smart Meals`** in the header.
- **Action:** Click **`Under ₹50`** to highlight pocket-friendly items (*Veg Sandwich ₹40*, *Masala Chai ₹15*), then switch to **`₹50–₹100`** and **`+ Add`** *Veg Rice Bowl ₹80*.

#### 4. Screen 4 — AI Smart Meal Finder (`1:15 – 1:40`)
- **Show standout planning feature:** Click **`AI Finder`** in the header.
- **Action:** Use Budget **`₹100`**, Time **`20 min`**, Preference **`Vegetarian`**, and click **`Find My Meal`**.
- **Explain transparency:** Point out the badge (`Transparent Rules-Based Engine` when no LLM key is set) ranking fitting meals with clear budget/time explanations, then click **`Add to Cart`**.

#### 5. Screen 5 — Cart & Checkout (`1:40 – 2:00`)
- **Action:** Click **`Cart · N`** in the header. Adjust item quantity with **`+`** / **`−`**, verify SQLite-persisted item subtotal + disclosed **`₹5`** packaging fee = Final Total, and select **`College Main Gate`**.
- **Safety note:** Point out that checkout says **Confirm Simulated Campus Order** — no real payment is taken and Swiggy `place_food_order` is never called. Click it to proceed.

#### 6. Screen 6 — Campus Pickup (`2:00 – 2:25`)
- **Explain the proposed campus workflow:** Point out the **`Proposed FoodieMinds Feature · Pilot Simulation`** tag, Order ID (`FM-XXXX`), unique pickup token, Demo QR code, and configurable campus/pickup point setup (**`Configure Pilot Locations`**).
- **Action:** Demonstrate vendor-side control by clicking **`Vendor: Mark Ready for Pickup`** and watch the status badge update immediately to **`Ready for Pickup`**.

#### 7. Screen 7 — Order Tracking & Swiggy MCP Inspector (`2:25 – 2:50`)
- **Action:** Click **`Track My Order`** to view the 4-stage simulated timeline (`Order Confirmed` → `Preparing` → `Ready for Pickup` → `Completed`) synced with the pickup status, then click **`Demo: Advance Stage`** to complete the order.
- **Closing check:** Click the Swiggy MCP status pill in the header to show the OAuth 2.1 + PKCE + Streamable HTTP integration and dynamically discovered `tools/list` catalog, then conclude.
