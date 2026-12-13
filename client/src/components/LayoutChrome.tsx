import { useEffect, useRef, useState } from 'react';
import { BRAND_LOGO_SRC } from '../assets/media';
import type { McpStatusResponse, PickupConfig, ScreenRoute } from '../types/api';
import { IconAi, IconExplore, IconHome, IconMeals, IconTrack } from './Icons';

interface HeaderProps {
  route: ScreenRoute;
  onNavigate: (route: ScreenRoute) => void;
  pickupConfig: PickupConfig | null;
  onOpenLocationModal: () => void;
  cartCount: number;
  mcpStatus: McpStatusResponse | null;
  onOpenMcpModal: () => void;
}

const NAV_ITEMS: Array<{ route: ScreenRoute; label: string; mobileLabel: string }> = [
  { route: 'home', label: 'Home', mobileLabel: 'Home' },
  { route: 'explore', label: 'Explore', mobileLabel: 'Explore' },
  { route: 'meals', label: 'Smart Meals', mobileLabel: 'Meals' },
  { route: 'ai', label: 'AI Finder', mobileLabel: 'AI Finder' },
  { route: 'track', label: 'My Orders', mobileLabel: 'My Orders' }
];

export function Header({
  route,
  onNavigate,
  pickupConfig,
  onOpenLocationModal,
  cartCount,
  mcpStatus,
  onOpenMcpModal
}: HeaderProps) {
  const isMcpLive = mcpStatus?.status === 'connected';
  const navLocationLabel = pickupConfig?.isConfigured
    ? pickupConfig.campusName || pickupConfig.collegeName
    : 'Set Campus';

  const prevCountRef = useRef<number | null>(null);
  const [cartBump, setCartBump] = useState(false);

  useEffect(() => {
    if (prevCountRef.current !== null && cartCount !== prevCountRef.current && cartCount > 0) {
      setCartBump(true);
      const timer = window.setTimeout(() => setCartBump(false), 450);
      prevCountRef.current = cartCount;
      return () => window.clearTimeout(timer);
    }
    prevCountRef.current = cartCount;
    return undefined;
  }, [cartCount]);

  return (
    <header>
      <div className="w">
        <button
          type="button"
          className="logo"
          onClick={() => onNavigate('home')}
          aria-label="Foodie Minds home"
        >
          <img className="fm-brand-logo" src={BRAND_LOGO_SRC} alt="Foodie Minds logo" />
          <span className="fm-header-wordmark">
            <span>Foodie</span>
            <b>Minds</b>
          </span>
        </button>

        <nav className="top" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.route}
              type="button"
              className={`nav-btn ${route === item.route ? 'on' : ''}`}
              onClick={() => onNavigate(item.route)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="loc"
          onClick={onOpenLocationModal}
          title={
            pickupConfig?.isConfigured
              ? `${pickupConfig.collegeName}${pickupConfig.campusName ? ' · ' + pickupConfig.campusName : ''} (${pickupConfig.pickupLocation})`
              : 'Set your college and campus pickup location'
          }
        >
          <span>{navLocationLabel}</span>
          <svg
            className="loc-caret"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        <button
          type="button"
          className="loc"
          onClick={onOpenMcpModal}
          style={{
            background: isMcpLive ? '#e9f7ef' : '#fff5ef',
            color: isMcpLive ? '#168b55' : '#8b4513',
            borderColor: isMcpLive ? '#ccebd8' : '#ffe0d1'
          }}
          title="View Swiggy Food MCP OAuth connection status"
        >
          {isMcpLive ? '● Live MCP Data' : '○ Demo / MCP Off'}
        </button>

        <button
          type="button"
          className={`cartb ${cartBump ? 'bump' : ''}`.trim()}
          onClick={() => onNavigate('cart')}
          aria-label={`View cart, ${cartCount} items`}
        >
          Cart · <span className="cart-count">{cartCount}</span>
        </button>
      </div>
    </header>
  );
}

export function MobileNav({
  route,
  onNavigate
}: {
  route: ScreenRoute;
  onNavigate: (route: ScreenRoute) => void;
}) {
  const iconFor = (r: ScreenRoute) => {
    if (r === 'home') return <IconHome />;
    if (r === 'explore') return <IconExplore />;
    if (r === 'meals') return <IconMeals />;
    if (r === 'ai') return <IconAi size={20} />;
    return <IconTrack />;
  };

  return (
    <nav className="bn" aria-label="Mobile navigation">
      {NAV_ITEMS.map((item) => (
        <button
          key={item.route}
          type="button"
          className={`nav-btn ${route === item.route ? 'on' : ''}`}
          onClick={() => onNavigate(item.route)}
        >
          <span>{iconFor(item.route)}</span>
          {item.mobileLabel}
        </button>
      ))}
    </nav>
  );
}

export function Footer({ onNavigate }: { onNavigate: (route: ScreenRoute) => void }) {
  return (
    <footer>
      <div className="w">
        <div>
          <b>
            <span className="brand-foodie">Foodie</span>
            <span className="brand-minds">Minds</span>
          </b>
          Good Food. Great Campus Vibes.
          <br />
          A proposed campus food concept.
        </div>
        <div>
          <b>Screens</b>
          <button type="button" className="footer-link" onClick={() => onNavigate('home')}>
            Home Dashboard
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('explore')}>
            Explore Nearby Food
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('meals')}>
            Smart Budget Meals
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('ai')}>
            AI Smart Meal Finder
          </button>
        </div>
        <div>
          <b>Ordering &amp; Pickup</b>
          <button type="button" className="footer-link" onClick={() => onNavigate('cart')}>
            Cart &amp; Checkout
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('pickup')}>
            Campus Pickup
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('track')}>
            Order Tracking
          </button>
        </div>
        <div>
          <b>Contact</b>
          hello@foodieminds.demo
        </div>
      </div>
    </footer>
  );
}
