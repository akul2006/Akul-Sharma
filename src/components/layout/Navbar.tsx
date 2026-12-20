import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Home, Menu, X } from 'lucide-react';
import { ADMIN_ENTRY_ROUTE } from '../../constants/routes.ts';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { ThemeSelector } from '../ui/ThemeSelector.tsx';

const ACTIVATION_CLICKS = 5;
const ACTIVATION_WINDOW_MS = 3000;
const SINGLE_CLICK_DELAY_MS = 260;

export function Navbar() {
  const { portfolio } = usePortfolio();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const clickTimestampsRef = useRef<number[]>([]);
  const singleClickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (singleClickTimerRef.current !== null) {
        window.clearTimeout(singleClickTimerRef.current);
      }
    };
  }, []);

  const handleBrandClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const now = Date.now();
    const recent = clickTimestampsRef.current.filter((t) => now - t <= ACTIVATION_WINDOW_MS);
    recent.push(now);
    clickTimestampsRef.current = recent;

    if (singleClickTimerRef.current !== null) {
      window.clearTimeout(singleClickTimerRef.current);
      singleClickTimerRef.current = null;
    }

    if (recent.length >= ACTIVATION_CLICKS) {
      clickTimestampsRef.current = [];
      setMobileOpen(false);
      navigate(ADMIN_ENTRY_ROUTE);
      return;
    }

    singleClickTimerRef.current = window.setTimeout(() => {
      singleClickTimerRef.current = null;
      setMobileOpen(false);
      navigate('/');
    }, SINGLE_CLICK_DELAY_MS);
  };

  const navItems = [
    { to: '/', label: 'Home', end: true },
    { to: '/about', label: 'About', end: false },
    { to: '/projects', label: 'Projects', end: false },
    ...(portfolio.siteSettings.showAndroidLabInNav
      ? [{ to: '/android-lab', label: 'Android Lab', end: false }]
      : []),
    { to: '/achievements', label: 'Achievements', end: false },
    { to: '/contact', label: 'Contact', end: false },
  ];

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md transition-colors"
      style={{
        background: 'var(--nav-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-3 sm:gap-6 lg:gap-8">
        {/* Zone 1: Single-line refined wordmark */}
        <Link
          to="/"
          onClick={handleBrandClick}
          className="font-display text-sm sm:text-xl font-bold tracking-tight whitespace-nowrap truncate min-w-0"
          style={{ color: 'var(--text-primary)' }}
        >
          Be Cool or Be Akul!
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-7">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className="relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
              style={({ isActive }) => ({
                color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
              })}
            >
              {({ isActive }) => (
                <>
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Mobile/Tablet Home + Theme Selector + Mobile Menu toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <NavLink
            to="/"
            end
            onClick={() => setMobileOpen(false)}
            aria-label="Home"
            className="lg:hidden h-10 sm:h-11 px-2.5 sm:px-3.5 rounded-lg border flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            style={({ isActive }) => ({
              backgroundColor: isActive ? 'var(--accent-tint)' : 'var(--bg-surface)',
              borderColor: isActive ? 'var(--accent-primary)' : 'var(--border-hairline)',
              color: isActive ? 'var(--accent-primary)' : 'var(--text-primary)',
            })}
          >
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Home</span>
          </NavLink>
          <ThemeSelector />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden w-10 h-10 sm:w-11 sm:h-11 rounded-lg border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Accessible Mobile & Tablet Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t px-4 py-4 space-y-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {navItems
            .filter((item) => item.to !== '/')
            .map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium transition-colors"
              style={({ isActive }) => ({
                backgroundColor: isActive ? 'var(--accent-tint)' : 'transparent',
                color: isActive ? 'var(--accent-primary)' : 'var(--text-primary)',
              })}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}
