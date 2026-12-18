import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  Code2,
  Compass,
  ExternalLink,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Smartphone,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.ts';
import { portfolioService } from '../../services/dataProvider.ts';
import type { AdminPortfolioPayload, PortfolioState } from '../../types/portfolio.ts';
import { AdminAuthGate } from './components/AdminAuthGate.tsx';
import { OverviewModule } from './modules/OverviewModule.tsx';
import { HeroManagerModule, ProfileManagerModule } from './modules/ProfileHeroModules.tsx';
import { ProjectsManagerModule } from './modules/ProjectsModule.tsx';
import { AndroidAppsManagerModule } from './modules/AndroidAppsModule.tsx';
import {
  AchievementsManagerModule,
  CertificationsManagerModule,
  EducationManagerModule,
} from './modules/CredentialsModules.tsx';
import {
  LearningInterestsManagerModule,
  SkillsManagerModule,
  SocialLinksManagerModule,
} from './modules/SkillsSocialModules.tsx';
import {
  AppearanceStudioModule,
  WebsiteSettingsModule,
} from './modules/AppearanceSettingsModules.tsx';

type ModuleId =
  | 'overview'
  | 'profile'
  | 'hero'
  | 'projects'
  | 'android'
  | 'education'
  | 'achievements'
  | 'certifications'
  | 'skills'
  | 'learning'
  | 'social'
  | 'appearance'
  | 'settings';

const NAV_MODULES: Array<{
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'Profile Manager', icon: User },
  { id: 'hero', label: 'Hero Manager', icon: Sparkles },
  { id: 'projects', label: 'Project Manager', icon: FolderKanban },
  { id: 'android', label: 'Android Lab Manager', icon: Smartphone },
  { id: 'education', label: 'Education Manager', icon: GraduationCap },
  { id: 'achievements', label: 'Manage Achievements', icon: Award },
  { id: 'certifications', label: 'Manage Certifications', icon: BadgeCheck },
  { id: 'skills', label: 'Technology Stack', icon: Code2 },
  { id: 'learning', label: 'Currently Exploring', icon: Compass },
  { id: 'social', label: 'Social Links Manager', icon: Link2 },
  { id: 'appearance', label: 'Appearance Studio', icon: Palette },
  { id: 'settings', label: 'Website Settings', icon: Settings },
];

export function AdminDashboardPage() {
  const { isAuthenticated, token, logout } = useAuth();
  const { applyPublicPortfolioUpdate } = usePortfolio();

  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [adminData, setAdminData] = useState<AdminPortfolioPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useDocumentMeta({
    title: 'Admin Console — Akul Sharma',
    description: 'Private administrative console for managing portfolio content, Android Development Lab, and site appearance.',
  });

  const loadAdminWorkspace = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    try {
      const payload = await portfolioService.getAdminPortfolio(token);
      setAdminData(payload);
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to load admin workspace.',
      });
    } finally {
      setLoadingData(false);
    }
  }, [token]);

  useEffect(() => {
    if (isAuthenticated && token) {
      void loadAdminWorkspace();
    } else {
      setAdminData(null);
    }
  }, [isAuthenticated, token, loadAdminWorkspace]);

  const handleSaveSection = async <K extends keyof PortfolioState>(
    section: K,
    nextValue: PortfolioState[K]
  ): Promise<PortfolioState[K]> => {
    if (!token) {
      throw new Error('Administrator session expired. Please sign in again.');
    }
    if (savingRef.current) {
      throw new Error('Another save operation is already in progress.');
    }
    savingRef.current = true;
    setSaving(true);
    setToast(null);
    try {
      const { data: savedSection, publicPortfolio } = await portfolioService.updateSection(
        section,
        nextValue,
        token
      );
      applyPublicPortfolioUpdate(publicPortfolio);
      setAdminData((prev) => (prev ? { ...prev, [section]: savedSection } : prev));
      setToast({
        type: 'success',
        message: 'Changes saved and published live to the public website.',
      });
      return savedSection;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to persist changes.';
      setToast({
        type: 'error',
        message,
      });
      throw err instanceof Error ? err : new Error(message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleSaveVoid = async <K extends keyof PortfolioState>(
    section: K,
    nextValue: PortfolioState[K]
  ): Promise<void> => {
    try {
      await handleSaveSection(section, nextValue);
    } catch {
      // Error toast is already displayed by handleSaveSection
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    if (!token) return;
    try {
      await portfolioService.deleteInquiry(id, token);
      setAdminData((prev) =>
        prev ? { ...prev, inquiries: prev.inquiries.filter((i) => i.id !== id) } : prev
      );
      setToast({ type: 'success', message: 'Inquiry deleted.' });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to delete inquiry.',
      });
    }
  };

  if (!isAuthenticated) {
    return <AdminAuthGate />;
  }

  const currentModuleMeta = NAV_MODULES.find((m) => m.id === activeModule) ?? NAV_MODULES[0];

  const renderSidebarItems = (onSelectExtra?: () => void) => (
    <nav aria-label="Admin modules" className="p-3 space-y-1">
      {NAV_MODULES.map((mod) => {
        const Icon = mod.icon;
        const active = activeModule === mod.id;
        return (
          <button
            key={mod.id}
            type="button"
            onClick={() => {
              setActiveModule(mod.id);
              setToast(null);
              if (onSelectExtra) onSelectExtra();
            }}
            title={sidebarCollapsed ? mod.label : undefined}
            className="w-full min-h-[42px] px-3 rounded-lg flex items-center gap-3 text-xs font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: active ? 'var(--accent-tint)' : 'transparent',
              color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
            }}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span className="truncate">{mod.label}</span>}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div
      className="min-h-screen flex"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r shrink-0 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div
          className="h-16 px-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {!sidebarCollapsed && (
            <span className="font-display font-bold text-base truncate">
              AKUL SHARMA<span style={{ color: 'var(--accent-primary)' }}>.</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{renderSidebarItems()}</div>
      </aside>

      {/* Mobile/Tablet Slide-Over Sidebar */}
      {mobileSidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="relative w-72 max-w-[85vw] h-full border-r flex flex-col z-10"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div
              className="h-16 px-4 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span className="font-display font-bold text-base">
                AKUL SHARMA<span style={{ color: 'var(--accent-primary)' }}>.</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                aria-label="Close sidebar"
                className="p-2 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderSidebarItems(() => setMobileSidebarOpen(false))}
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header
          className="h-16 px-4 sm:px-6 border-b flex items-center justify-between gap-4 sticky top-0 z-30"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs sm:text-sm truncate">
              <span style={{ color: 'var(--text-muted)' }}>Admin</span>
              <span className="mx-2" style={{ color: 'var(--text-muted)' }}>/</span>
              <span className="font-semibold">{currentModuleMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            >
              <span className="hidden sm:inline">View Live Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => void logout()}
              className="h-9 px-3.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {/* Feedback Toast Banner */}
        {toast && (
          <div
            role="status"
            className="mx-4 sm:mx-6 mt-4 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
            style={{
              backgroundColor:
                toast.type === 'success' ? 'var(--accent-tint)' : 'rgba(220, 38, 38, 0.08)',
              borderColor: toast.type === 'success' ? 'var(--accent-primary)' : '#DC2626',
            }}
          >
            <span className="flex items-center gap-2">
              <CheckCircle2
                className="w-4 h-4 shrink-0"
                style={{ color: toast.type === 'success' ? 'var(--accent-primary)' : '#DC2626' }}
              />
              {toast.message}
            </span>
            <button type="button" onClick={() => setToast(null)} className="text-xs underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Active Module Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {loadingData || !adminData ? (
            <div className="space-y-4">
              <div className="h-12 w-64 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--bg-surface)' }} />
              <div className="h-64 rounded-2xl border animate-pulse" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }} />
            </div>
          ) : (
            <>
              {activeModule === 'overview' && (
                <OverviewModule
                  data={adminData}
                  onNavigateModule={(id) => setActiveModule(id as ModuleId)}
                />
              )}
              {activeModule === 'profile' && (
                <ProfileManagerModule
                  initial={adminData.profile}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('profile', next)}
                />
              )}
              {activeModule === 'hero' && (
                <HeroManagerModule
                  initial={adminData.hero}
                  profile={adminData.profile}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('hero', next)}
                />
              )}
              {activeModule === 'projects' && (
                <ProjectsManagerModule
                  initial={adminData.projects}
                  saving={saving}
                  onSave={(next) => handleSaveSection('projects', next)}
                />
              )}
              {activeModule === 'android' && (
                <AndroidAppsManagerModule
                  initial={adminData.androidApps}
                  saving={saving}
                  onSave={(next) => handleSaveSection('androidApps', next)}
                />
              )}
              {activeModule === 'education' && (
                <EducationManagerModule
                  initial={adminData.education}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('education', next)}
                />
              )}
              {activeModule === 'achievements' && (
                <AchievementsManagerModule
                  initial={adminData.achievements}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('achievements', next)}
                />
              )}
              {activeModule === 'certifications' && (
                <CertificationsManagerModule
                  initial={adminData.certifications}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('certifications', next)}
                />
              )}
              {activeModule === 'skills' && (
                <SkillsManagerModule
                  initial={adminData.skills}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('skills', next)}
                />
              )}
              {activeModule === 'learning' && (
                <LearningInterestsManagerModule
                  initial={adminData.learningInterests ?? []}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('learningInterests', next)}
                />
              )}
              {activeModule === 'social' && (
                <SocialLinksManagerModule
                  initial={adminData.socialLinks}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('socialLinks', next)}
                />
              )}
              {activeModule === 'appearance' && (
                <AppearanceStudioModule
                  initial={adminData.siteSettings}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('siteSettings', next)}
                />
              )}
              {activeModule === 'settings' && (
                <WebsiteSettingsModule
                  initial={adminData.siteSettings}
                  inquiries={adminData.inquiries}
                  persistenceMode={adminData.persistenceMode}
                  saving={saving}
                  onSave={(next) => handleSaveVoid('siteSettings', next)}
                  onDeleteInquiry={handleDeleteInquiry}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
