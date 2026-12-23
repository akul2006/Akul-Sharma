import React, { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { PortfolioProvider } from './context/PortfolioContext.tsx';
import { Navbar } from './components/layout/Navbar.tsx';
import { Footer } from './components/layout/Footer.tsx';
import { BackToTopButton } from './components/ui/BackToTopButton.tsx';
import { FloatingHomeButton, ScrollToBottomButton } from './components/ui/ScrollToBottomButton.tsx';
import { AkulAiWidget } from './components/ai/AkulAiWidget.tsx';
import { ADMIN_ENTRY_ROUTE } from './constants/routes.ts';
import { HomePage } from './pages/public/HomePage.tsx';
import { AboutPage } from './pages/public/AboutPage.tsx';
import { ProjectsPage } from './pages/public/ProjectsPage.tsx';
import { ProjectDetailPage } from './pages/public/ProjectDetailPage.tsx';
import { AndroidLabPage } from './pages/public/AndroidLabPage.tsx';
import { AndroidAppDetailPage } from './pages/public/AndroidAppDetailPage.tsx';
import { AchievementsPage } from './pages/public/AchievementsPage.tsx';
import { ContactPage } from './pages/public/ContactPage.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';
import {
  consumePendingScrollRestore,
  isAllowedOrigin,
  readRouteScrollSnapshot,
  saveRouteScrollSnapshot,
} from './utils/returnNavigation.ts';

function ScrollManager() {
  const { pathname, hash, state } = useLocation();
  const navigationType = useNavigationType();

  // Keep live scroll snapshots for origin pages (/, /projects, /android-lab)
  useEffect(() => {
    if (!isAllowedOrigin(pathname)) return;
    const onScroll = () => {
      saveRouteScrollSnapshot(pathname, window.scrollY);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  useEffect(() => {
    const stateRestore =
      state &&
      typeof state === 'object' &&
      'restoreScrollY' in state &&
      typeof (state as { restoreScrollY?: unknown }).restoreScrollY === 'number'
        ? (state as { restoreScrollY: number }).restoreScrollY
        : null;

    const pendingRestore = consumePendingScrollRestore(pathname);
    const popRestore = navigationType === 'POP' ? readRouteScrollSnapshot(pathname) : null;

    const targetY = stateRestore ?? pendingRestore ?? popRestore;

    if (typeof targetY === 'number' && targetY >= 0) {
      const applyScroll = () => {
        window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
      };
      applyScroll();
      const raf = window.requestAnimationFrame(applyScroll);
      const timer = window.setTimeout(applyScroll, 60);
      return () => {
        window.cancelAnimationFrame(raf);
        window.clearTimeout(timer);
      };
    }

    if (hash) {
      const targetId = hash.slice(1);
      const scrollToAnchor = () => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'auto' });
        }
      };
      const timer = window.setTimeout(scrollToAnchor, 50);
      return () => window.clearTimeout(timer);
    }

    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, hash, state, navigationType]);

  return null;
}

function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: 'var(--bg-page-backdrop)' }}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-blue-600 focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
      <FloatingHomeButton />
      <ScrollToBottomButton />
      <BackToTopButton />
      <AkulAiWidget />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-24 text-center space-y-4">
      <h1 className="font-display text-4xl font-bold" style={{ color: 'var(--text-primary)' }}>
        Page not found
      </h1>
      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
        The requested route does not exist on this portfolio.
      </p>
      <Link
        to="/"
        className="inline-flex items-center px-5 py-2.5 rounded-lg text-sm font-semibold"
        style={{
          backgroundColor: 'var(--accent-primary)',
          color: 'var(--accent-contrast)',
        }}
      >
        Return Home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <PortfolioProvider>
            <BrowserRouter>
              <ScrollManager />
              <Routes>
                <Route path={`${ADMIN_ENTRY_ROUTE}/*`} element={<AdminDashboardPage />} />
                <Route
                  path="/"
                  element={
                    <PublicLayout>
                      <HomePage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/about"
                  element={
                    <PublicLayout>
                      <AboutPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/projects"
                  element={
                    <PublicLayout>
                      <ProjectsPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/projects/:slug"
                  element={
                    <PublicLayout>
                      <ProjectDetailPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/android-lab"
                  element={
                    <PublicLayout>
                      <AndroidLabPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/android-lab/:slug"
                  element={
                    <PublicLayout>
                      <AndroidAppDetailPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/achievements"
                  element={
                    <PublicLayout>
                      <AchievementsPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/contact"
                  element={
                    <PublicLayout>
                      <ContactPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="*"
                  element={
                    <PublicLayout>
                      <NotFoundPage />
                    </PublicLayout>
                  }
                />
              </Routes>
            </BrowserRouter>
          </PortfolioProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
