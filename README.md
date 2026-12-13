# FoodieMinds — Campus Food Discovery, Smart Budget Meals & Pickup Prototype

> **Good Food. Great Campus Vibes.**  
> Built for the **Swiggy Food for Thought 2.0** challenge — combining live **Swiggy Food MCP** discovery (`OAuth 2.1 + PKCE` over `Streamable HTTP`) with a proposed **Campus Gate Pickup** & **Student Budget Meal Finder** experience.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=fff)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=fff)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=fff)
![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=fff)
![Swiggy MCP](https://img.shields.io/badge/Swiggy_Food_MCP-OAuth_2.1_%2B_PKCE-FF5200)

---

## Table of Contents

- [Overview & Problem Statement](#overview--problem-statement)
- [The Seven Core Screens](#the-seven-core-screens)
- [Architecture](#architecture)
- [Swiggy Food MCP Integration](#swiggy-food-mcp-integration)
- [Live Swiggy MCP vs. Campus Pilot Simulations](#live-swiggy-mcp-vs-campus-pilot-simulations)
- [Tech Stack & Project Structure](#tech-stack--project-structure)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [API Endpoints Overview](#api-endpoints-overview)
- [Verification & Scripts](#verification--scripts)
- [Implemented Features vs. Approval Scope](#implemented-features-vs-approval-scope)

---

## Overview & Problem Statement

College students regularly face three practical hurdles around campus dining:
1. **Campus gate delivery friction**: Doorstep delivery is often restricted at hostel or college gates, causing long waits and coordination overhead.
2. **Tight budgets & class breaks**: Students decide meals primarily around pocket budget (`₹40–₹120`) and break duration (`10–20 min`), rather than open-ended restaurant browsing.
3. **Hyper-local stalls outside aggregator feeds**: Campus dhabas, chai points, and snack corners sit right outside college gates alongside larger Swiggy restaurant partners.

**FoodieMinds** models an integrated campus companion on top of the approved FoodieMinds orange-and-white design (`#FF5200` primary, `#8B0000` wordmark accent, `#171A1F` dark text):
- Connects directly to **`https://mcp.swiggy.com/food`** via the official `@modelcontextprotocol/sdk` (`OAuth 2.1 + PKCE` & `Streamable HTTP`) for authorized live restaurant and menu discovery.
- Runs a **separate local SQLite pilot database** for un-onboarded campus vendors, persisted student carts, budget meal discovery, configurable campus pickup points, demo QR pickup tokens, and vendor-simulated order stages.
- Enforces **strict data honesty and payment safety**: live Swiggy records (`Live MCP Data`) and local demo vendors (`Demo Vendor Data`) are never mixed silently, and real Swiggy order placement (`place_food_order`) is disabled by default (`SWIGGY_ENABLE_ORDER_PLACEMENT=false`).

---

## The Seven Core Screens

| # | Screen | Route | Highlights |
| :-: | :--- | :--- | :--- |
| **1** | **Home / Campus Dashboard** | `#home` | FoodieMinds branding & orange landing hero (`MADE FOR CAMPUS LIFE`), live dish/vendor search bar, feature cards (`Nearby Food`, `Smart Budget Meals`, `Campus Pickup`), 4 craving categories, popular student picks, affordable picks under ₹100, and campus vendors. |
| **2** | **Explore Nearby Food** | `#explore` | Search by vendor or dish, category chips (`All`, `Meals`, `Snacks`, `Beverages`, `Combos`), `Vegetarian`, `Price: Low to High`, `Prep Time: Fastest`, `Under 10 min`, vendor menu modal, and separate **Live Swiggy MCP Restaurants** vs. **Local Campus Vendors**. |
| **3** | **Smart Budget Meals** | `#meals` | Student budget filters (`Under ₹50`, `₹50–₹100`, `₹100–₹150`) + `Veg Only` filter with value badges (`Super saver`, `Great value`, `Full meal`) and direct `+ Add` cart actions. |
| **4** | **AI Smart Meal Finder** | `#ai` | Takes budget (`₹`), available prep time (`min`), dietary preference (`Vegetarian`, `Non-Vegetarian`, `Any`), and optional category; ranks fitting meals transparently with explanations and working `Add to Cart` buttons. |
| **5** | **Cart & Checkout** | `#cart` | SQLite-persisted basket surviving reloads, `−`/`+`/Remove quantity controls, item subtotal, disclosed ₹5 demo packaging fee, grand total, proposed campus pickup point selector, and safe simulated checkout. |
| **6** | **Campus Pickup** | `#pickup` | Configurable pilot college & pickup points (`College Main Gate`, `Designated Campus Pickup Point`), confirmed order ID (`FM-XXXX`), unique demo pickup token, generated QR code, runner instructions, and controlled vendor simulation controls. |
| **7** | **Order Tracking** | `#track` | Interactive 4-stage timeline (`Order Confirmed` → `Preparing` → `Ready for Pickup` → `Completed`), recent demo order switcher, controlled demo advance & vendor simulation buttons, and optional read-only `track_food_order` check when OAuth-connected. |

---

## Architecture

```text
React 19 + Vite + TypeScript (client/)
        │
        │  REST (/api/*) + Session ID (x-session-id)
        ▼
Express 4 + TypeScript Server (server/)
  ├── mcpService.ts          ──► Streamable HTTP + OAuth 2.1 PKCE ──► https://mcp.swiggy.com/food
  ├── restaurantService.ts   ──┐
  ├── menuService.ts         ──┼──► Separate Live MCP vs. Local SQLite Demo Campus DB
  ├── recommendationService  ──┤
  ├── cartService.ts         ──┤
  ├── pickupService.ts       ──┼──► Built-in SQLite (node:sqlite / data/foodieminds.sqlite)
  └── order / tracking       ──┘
```

### Data Honesty & Status Labels
The top header pill and Explore status strip always reflect actual runtime connectivity:
- **`● Live MCP Data`**: Authenticated OAuth 2.1 session active with tools discovered via `tools/list`.
- **`○ Demo / MCP Off`** / **`MCP Not Connected`**: No Swiggy OAuth session active; demo campus workflows remain 100% functional without fabricating live Swiggy responses.

---

## Swiggy Food MCP Integration

Official endpoint & docs: `https://mcp.swiggy.com/food` ([Swiggy MCP Builders Docs](https://mcp.swiggy.com/builders/docs/))

1. **Streamable HTTP Transport**: Implemented via `@modelcontextprotocol/sdk` (`StreamableHTTPClientTransport` + `Client`).
2. **OAuth 2.1 with PKCE (`S256`) & Dynamic Client Registration**:
   - `SqliteOAuthProvider` handles RFC 8414 / RFC 9728 metadata discovery, `POST /auth/register`, `GET /auth/authorize` (Swiggy browser phone + OTP login), `POST /auth/token`, and `POST /auth/logout`.
   - PKCE `code_verifier`, OAuth client registrations, and JWT tokens are stored **only on the server** inside SQLite — never exposed in frontend JavaScript or `.env`.
3. **Dynamic Tool Discovery (`tools/list`)**: Discovers live tool names and JSON input schemas at runtime (20 Swiggy Food tools when authorized, including `get_addresses`, `search_restaurants`, `get_restaurant_menu`, `search_menu`, and `track_food_order`).
4. **Checkout Guardrail**: Calls to `place_food_order` are blocked by default unless `SWIGGY_ENABLE_ORDER_PLACEMENT=true` and an explicit confirmation flag are supplied.

---

## Live Swiggy MCP vs. Campus Pilot Simulations

| Feature | Mode / Label | How It Works |
| :--- | :--- | :--- |
| **Swiggy Restaurant Search** (`#explore`) | **Live MCP Data** | Calls `get_addresses` + `search_restaurants` on `https://mcp.swiggy.com/food` when OAuth-connected. |
| **Swiggy Menus** (`#explore`) | **Live MCP Data** | Calls `get_restaurant_menu` using live `restaurantId` & `addressId`; shown read-only (`Live Item`). |
| **Swiggy Order Tracking** (`#track`) | **Live MCP Data** | Optional read-only `track_food_order` check for authorized Swiggy orders. |
| **Local Campus Stalls & Menus** | **Demo Vendor Data** | Local SQLite catalog (`Sharma Dhaba`, `Gate Snacks Corner`, `Tapri Chai Point`, `Rolls Junction`). |
| **AI Smart Meal Finder** (`#ai`) | **Rules-Based Engine** *(or optional LLM)* | Deterministic scoring by budget fit, prep speed, dietary tag, and category; optional OpenAI/Gemini natural-language phrasing only when real API keys are provided. |
| **Cart, Pickup & Order Stages** | **Proposed Campus Pilot Simulation** | Persists cart + simulated order (`FM-XXXX`), demo QR token, configurable pilot points, and vendor simulation buttons (`Accept & Prepare`, `Mark Ready for Pickup`, `Completed`). |

---

## Tech Stack & Project Structure

- **Frontend**: React 19, TypeScript, Vite 6, modular CSS preserving the approved `FoodieMinds` design system and embedded WebP photography
- **Backend**: Node.js (`>= 22.13`, built with `v24.18.0`), Express 4, TypeScript, built-in `node:sqlite`, `@modelcontextprotocol/sdk`

```text
FoodieMinds/
├── client/                  # React 19 + Vite + TypeScript frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts       # Vite dev server (:5173) & /api proxy (:4000)
│   └── src/
│       ├── assets/          # Exact base64 WebP logo & food photos (media.ts)
│       ├── components/      # LayoutChrome, FoodCard, VendorCard, modals
│       ├── screens/         # Home, Explore, SmartMeals, AiFinder, Cart, CampusPickup, OrderTracking
│       ├── services/        # Typed REST API client (apiClient.ts)
│       ├── styles/          # Approved FoodieMinds visual styles (foodieminds.css)
│       └── types/           # Frontend API types
├── server/                  # Express + SQLite + Swiggy MCP backend
│   ├── package.json
│   └── src/
│       ├── config/          # Environment loader & defaults (env.ts)
│       ├── db/              # SQLite schema & demo seed data (database.ts)
│       ├── routes/          # REST API & OAuth 2.1 callback routes (api.ts)
│       ├── services/        # mcpService, restaurantService, menuService, recommendationService,
│       │                    # cartService, pickupService, orderService, trackingService
│       ├── types/           # Backend domain interfaces
│       └── index.ts         # Express server entry + production static bundle serving
├── scripts/
│   ├── dev.mjs              # Launches frontend + backend and displays live MCP readiness banner
│   └── test-api.mjs         # End-to-end API, SQLite persistence & guardrail integration suite
├── DEMO_WALKTHROUGH.md      # Timed 2–3 minute judge demo walkthrough guide
├── .env.example             # Safe configuration placeholders
└── package.json             # Workspace scripts
```

---

## Getting Started

### Prerequisites
- **Node.js `>= 22.13`** (uses built-in `node:sqlite`; tested on Node `v24.18.0`) and **npm**.

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional in Demo Mode)
```bash
cp .env.example .env
```
No credentials or Swiggy login are required to run **Demo Mode**.

### 3. Launch Development Mode (Recommended for Demo)
```bash
npm run dev
```
- **App URL**: `http://localhost:5173`
- **API Health**: `http://localhost:4000/api/health`
- The terminal prints a startup summary showing active ports, live Swiggy MCP connection/tool count, and confirmation that real order placement is disabled.
- Follow [DEMO_WALKTHROUGH.md](DEMO_WALKTHROUGH.md) for the complete 2–3 minute walkthrough script.

### 4. Production Build & Single-Server Start
```bash
npm run build
npm start
```
Serves both API and built React frontend from `http://localhost:4000`.

### 5. Connecting Swiggy Food MCP (Live Mode)
1. Start the app (`npm run dev` or `npm start`).
2. Click **`○ Demo / MCP Off`** in the header (or **`Connect Swiggy MCP (OAuth 2.1)`** on Screen 2).
3. Click **`Connect Swiggy MCP (OAuth 2.1)`** and complete phone + OTP authentication in Swiggy's browser consent window.
4. Swiggy redirects back to `/api/mcp/oauth/callback`, the Express backend exchanges the PKCE authorization code, runs `tools/list`, and persists the token server-side in SQLite.
5. The header badge switches to **`● Live MCP Data`** and enables **`Query Live Swiggy MCP`** on the Explore screen.

---

## Environment Configuration

All variables are defined in [`.env.example`](.env.example):

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `4000` | Express API port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed frontend CORS origin & OAuth completion link |
| `SQLITE_DB_PATH` | `./data/foodieminds.sqlite` | Local SQLite database file path |
| `SWIGGY_MCP_URL` | `https://mcp.swiggy.com/food` | Swiggy Food MCP Streamable HTTP endpoint |
| `SWIGGY_OAUTH_BASE_URL` | `https://mcp.swiggy.com` | Swiggy OAuth 2.1 authorization server base |
| `SWIGGY_OAUTH_REDIRECT_URI` | `http://localhost:4000/api/mcp/oauth/callback` | Backend PKCE callback endpoint |
| `SWIGGY_MCP_CLIENT_ID` | *(blank)* | Optional static client ID (uses Dynamic Client Registration when blank) |
| `SWIGGY_ENABLE_ORDER_PLACEMENT` | `false` | Keeps `place_food_order` disabled in competition demo mode |
| `PILOT_CAMPUS_NAME` | `Main Campus` | Default pilot college displayed in header and pickup screens |
| `PILOT_PICKUP_POINTS` | `College Main Gate,Designated Campus Pickup Point` | Comma-separated initial campus pickup locations |
| `LLM_PROVIDER`, `GEMINI_API_KEY`, `OPENAI_API_KEY` | *(blank)* | Optional natural-language phrasing for AI Smart Meal Finder |

---

## API Endpoints Overview

- **Health & MCP OAuth**: `GET /api/health`, `GET /api/mcp/status`, `POST /api/mcp/oauth/start`, `GET /api/mcp/oauth/callback`, `POST /api/mcp/disconnect`, `GET /api/mcp/tools`, `GET /api/mcp/addresses`
- **Discovery & Menus**: `GET /api/vendors`, `GET /api/vendors/:id/menu`, `GET /api/menu`, `GET /api/swiggy/restaurants`, `GET /api/swiggy/restaurants/:externalId/menu`, `GET /api/swiggy/search`
- **Budget & Meal Finder**: `GET /api/meals/budget`, `POST /api/ai/recommend`
- **Cart & Pickup Config**: `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:itemId`, `DELETE /api/cart/items/:itemId`, `DELETE /api/cart`, `PATCH /api/cart/pickup`, `GET /api/pickup/config`, `PUT /api/pickup/config`
- **Simulated Checkout & Tracking**: `POST /api/checkout/simulate`, `GET /api/orders`, `GET /api/orders/:orderId`, `POST /api/orders/:orderId/advance`, `POST /api/orders/:orderId/vendor-simulate`, `GET /api/swiggy/orders/track`

---

## Verification & Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts backend (`:4000`) + Vite frontend (`:5173`) for live demo |
| `npm run typecheck` | Runs `tsc --noEmit` across both `server` and `client` workspaces |
| `npm run build` | Compiles TypeScript server and Vite production client bundle |
| `npm start` | Runs production Express server serving `client/dist` and `/api` on `:4000` |
| `npm run test:api` | Executes automated integration tests against an isolated SQLite test DB (`Demo Mode`, cart persistence, filters, recommendations, simulated checkout/tracking, MCP guardrails) |

---

## Implemented Features vs. Approval Scope

### Implemented Now
- Complete 7-screen React + TypeScript interface preserving the approved FoodieMinds branding (`#FF5200` / `#8B0000`), chef-hat logo, category cards, and food photography.
- Full Express + SQLite backend with separated services for MCP, restaurant discovery, menus, recommendations, cart persistence, configurable pickup points, simulated checkout, and vendor stage simulation.
- Official `@modelcontextprotocol/sdk` Swiggy Food MCP integration over Streamable HTTP with OAuth 2.1 PKCE, RFC 7591 Dynamic Client Registration, dynamic `tools/list` schema discovery, and live `get_addresses` / `search_restaurants` / `get_restaurant_menu` retrieval when authorized.

### Requiring Swiggy Authorization or Campus Operational Approval
- **Live Order Placement & Payments (`place_food_order`)**: Disabled by default (`SWIGGY_ENABLE_ORDER_PLACEMENT=false`); production execution requires Swiggy partner/builder approval and explicit user payment authorization.
- **Physical Campus Pickup Operations**: Configurable pickup points (`College Main Gate`, `Designated Campus Pickup Point`), demo tokens, and runner instructions model a proposed campus pilot workflow requiring formal college administration and local vendor agreements.
- **Real-Time Vendor POS Sync**: Local stall order states (`Order Confirmed` → `Preparing` → `Ready for Pickup` → `Completed`) are controlled via demo simulation actions until onboarded merchants connect live tablets/webhooks.
