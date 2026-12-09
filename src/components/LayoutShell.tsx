import React, { useState } from 'react';
import {
  Sprout,
  Package,
  Calculator,
  TrendingUp,
  MessageSquareQuote,
  Building2,
  Users,
  LogOut,
  Menu,
  X,
  Globe,
  LayoutGrid,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULE_LABELS, SUPPLY_PROCUREMENT_META } from '../i18n';
import { COMPANY_LOGO_URL, type ModulePermission } from '../types';

export type PortalModuleKey =
  | 'supply_procurement'
  | Exclude<ModulePermission, 'fresh_supply' | 'procurement'>;

export type ActiveTab = 'home' | PortalModuleKey | 'accounts';

interface LayoutShellProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  children: React.ReactNode;
}

export const PORTAL_NAV_ORDER: PortalModuleKey[] = [
  'supply_procurement',
  'products_pricing',
  'costing',
  'sales',
  'quote_requests',
  'company_info',
];

export const PORTAL_NAV_ICONS: Record<PortalModuleKey, React.ComponentType<{ className?: string }>> = {
  supply_procurement: Sprout,
  products_pricing: Package,
  costing: Calculator,
  sales: TrendingUp,
  quote_requests: MessageSquareQuote,
  company_info: Building2,
};

export const LayoutShell: React.FC<LayoutShellProps> = ({ activeTab, onSelectTab, children }) => {
  const {
    lang,
    setLang,
    t,
    userProfile,
    firebaseUser,
    isAdmin,
    isPrimaryAdmin,
    hasPermission,
    signOutUser,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const canViewPortalModule = (key: PortalModuleKey) =>
    key === 'supply_procurement'
      ? hasPermission('fresh_supply') || hasPermission('procurement')
      : hasPermission(key);

  const visibleModules = PORTAL_NAV_ORDER.filter(canViewPortalModule);

  const getModuleTitle = (key: PortalModuleKey) =>
    key === 'supply_procurement' ? SUPPLY_PROCUREMENT_META[lang] : MODULE_LABELS[key]?.[lang] || '';

  const activeTitle =
    activeTab === 'home'
      ? lang === 'vi'
        ? 'Chọn phân hệ làm việc'
        : 'Select Workspace Module'
      : activeTab === 'accounts'
      ? t.accountMgmt
      : getModuleTitle(activeTab);

  const roleText = isPrimaryAdmin
    ? t.primaryAdminBadge
    : isAdmin
    ? t.adminBadge
    : t.staffBadge;

  const displayName = userProfile?.displayName || firebaseUser?.displayName || firebaseUser?.email || 'User';

  const handleNavClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F7F8F5] flex flex-col lg:flex-row">
      {/* Sidebar Desktop + Mobile Drawer */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-[268px] bg-white border-r border-[#E2E6DF] flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="px-5 py-5 border-b border-[#E2E6DF] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
            >
              <img
                src={COMPANY_LOGO_URL}
                alt="Logo Công ty TNHH Lê Trung Thiên"
                className="w-10 h-10 rounded-full object-cover bg-white shrink-0"
              />
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-[#172318] truncate">
                  {t.companyShort}
                </div>
                <div className="text-xs text-[#5A6B5C] truncate">
                  {lang === 'vi' ? 'Điều hành nội bộ' : 'Internal Portal'}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-[#5A6B5C] hover:bg-[#F7F8F5]"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm font-medium transition-colors cursor-pointer mb-2 ${
                activeTab === 'home'
                  ? 'bg-[#315C32] text-white'
                  : 'text-[#172318] hover:bg-[#EEF6E2]/70 hover:text-[#315C32]'
              }`}
            >
              <LayoutGrid
                className={`w-4 h-4 shrink-0 ${
                  activeTab === 'home' ? 'text-[#8DBF45]' : 'text-[#5A6B5C]'
                }`}
              />
              <span className="truncate">
                {lang === 'vi' ? 'Trang chủ (Chọn mục)' : 'Home (All Modules)'}
              </span>
            </button>

            <div className="px-3 pb-1.5 text-[11px] font-semibold text-[#5A6B5C]">
              {lang === 'vi' ? 'Phân hệ nghiệp vụ' : 'Operations Modules'}
            </div>
            {visibleModules.map((modKey) => {
              const Icon = PORTAL_NAV_ICONS[modKey];
              const isActive = activeTab === modKey;
              return (
                <button
                  key={modKey}
                  type="button"
                  onClick={() => handleNavClick(modKey)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#315C32] text-white'
                      : 'text-[#172318] hover:bg-[#EEF6E2]/70 hover:text-[#315C32]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#8DBF45]' : 'text-[#5A6B5C]'}`} />
                  <span className="truncate">{getModuleTitle(modKey)}</span>
                </button>
              );
            })}

            {isAdmin && (
              <div className="pt-4 mt-4 border-t border-[#E2E6DF]">
                <div className="px-3 pb-1.5 text-[11px] font-semibold text-[#5A6B5C]">
                  {lang === 'vi' ? 'Quản trị hệ thống' : 'Administration'}
                </div>
                <button
                  type="button"
                  onClick={() => handleNavClick('accounts')}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm font-medium transition-colors cursor-pointer ${
                    activeTab === 'accounts'
                      ? 'bg-[#315C32] text-white'
                      : 'text-[#172318] hover:bg-[#EEF6E2]/70 hover:text-[#315C32]'
                  }`}
                >
                  <Users
                    className={`w-4 h-4 shrink-0 ${
                      activeTab === 'accounts' ? 'text-[#8DBF45]' : 'text-[#5A6B5C]'
                    }`}
                  />
                  <span className="truncate">{t.accountMgmt}</span>
                </button>
              </div>
            )}
          </nav>
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-[#E2E6DF] bg-[#FAFBF9] space-y-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#172318] truncate">{displayName}</div>
            <div className="text-xs text-[#5A6B5C] truncate">
              {roleText} · {userProfile?.username || firebaseUser?.email}
            </div>
          </div>
          <button
            type="button"
            onClick={signOutUser}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#E2E6DF] bg-white text-xs font-semibold text-[#172318] hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, concise single-line actions on right */}
        <header className="no-print sticky top-0 z-20 bg-white border-b border-[#E2E6DF] px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E2E6DF] text-[#172318]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => handleNavClick('home')}
                className="hidden sm:inline text-[#5A6B5C] hover:text-[#315C32] whitespace-nowrap cursor-pointer"
              >
                {t.companyFull}
              </button>
              <span className="hidden sm:inline text-[#5A6B5C]" aria-hidden="true">/</span>
              <h1 className="font-display font-bold text-[#172318] truncate">{activeTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {activeTab !== 'home' && (
              <button
                type="button"
                onClick={() => handleNavClick('home')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E2E6DF] bg-white text-xs font-semibold text-[#315C32] hover:border-[#315C32] cursor-pointer whitespace-nowrap"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {lang === 'vi' ? 'Tất cả mục' : 'All Modules'}
                </span>
              </button>
            )}
            <div className="flex items-center gap-1 p-1 bg-[#F1F3EE] rounded-lg border border-[#E2E6DF]">
              <Globe className="w-3.5 h-3.5 text-[#5A6B5C] ml-1.5 hidden sm:block" />
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'vi' ? 'bg-white text-[#315C32] shadow-xs' : 'text-[#5A6B5C] hover:text-[#172318]'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'en' ? 'bg-white text-[#315C32] shadow-xs' : 'text-[#5A6B5C] hover:text-[#172318]'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
