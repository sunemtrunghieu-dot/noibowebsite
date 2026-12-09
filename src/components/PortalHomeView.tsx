import React from 'react';
import { Users, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULE_LABELS, SUPPLY_PROCUREMENT_META } from '../i18n';
import {
  PORTAL_NAV_ORDER,
  PORTAL_NAV_ICONS,
  type ActiveTab,
  type PortalModuleKey,
} from './LayoutShell';
import { COMPANY_LOGO_URL } from '../types';

interface PortalHomeViewProps {
  onSelectTab: (tab: ActiveTab) => void;
}

export const PortalHomeView: React.FC<PortalHomeViewProps> = ({ onSelectTab }) => {
  const { lang, t, userProfile, firebaseUser, isAdmin, isPrimaryAdmin, hasPermission } = useApp();

  const visibleModules = PORTAL_NAV_ORDER.filter((m) =>
    m === 'supply_procurement'
      ? hasPermission('fresh_supply') || hasPermission('procurement')
      : hasPermission(m)
  );
  const getModuleMeta = (key: PortalModuleKey) =>
    key === 'supply_procurement' ? SUPPLY_PROCUREMENT_META : MODULE_LABELS[key];
  const displayName =
    userProfile?.displayName || firebaseUser?.displayName || firebaseUser?.email || 'User';
  const roleText = isPrimaryAdmin
    ? t.primaryAdminBadge
    : isAdmin
    ? t.adminBadge
    : t.staffBadge;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-[#315C32] text-white rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4">
          <img
            src={COMPANY_LOGO_URL}
            alt="Logo Công ty TNHH Lê Trung Thiên"
            className="w-14 h-14 rounded-full object-cover bg-white p-0.5 shrink-0 shadow-xs"
          />
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#C8E89A]">
              {roleText} · {t.companyFull}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {lang === 'vi' ? `Xin chào, ${displayName}` : `Welcome, ${displayName}`}
            </h2>
            <p className="text-sm text-[#D7EAD0] max-w-2xl">
              {lang === 'vi'
                ? 'Vui lòng chọn phân hệ nghiệp vụ bên dưới để bắt đầu quản lý và điều hành dữ liệu nội bộ.'
                : 'Select an operations module below to manage internal company data.'}
            </p>
          </div>
        </div>
        <div className="text-xs text-[#D7EAD0] bg-white/10 border border-white/15 rounded-xl px-4 py-3 shrink-0">
          <div className="font-semibold text-white">
            {lang === 'vi' ? 'Phân hệ được cấp quyền' : 'Authorized Modules'}
          </div>
          <div className="font-mono-num text-lg font-bold text-[#8DBF45] mt-0.5">
            {visibleModules.length + (isAdmin ? 1 : 0)}
          </div>
        </div>
      </div>

      {/* Module Picker Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleModules.map((modKey) => {
          const Icon = PORTAL_NAV_ICONS[modKey];
          const meta = getModuleMeta(modKey);
          return (
            <button
              key={modKey}
              type="button"
              onClick={() => onSelectTab(modKey)}
              className="group bg-white border border-[#E2E6DF] hover:border-[#315C32] rounded-xl p-5 text-left transition-all hover:shadow-sm flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-xl bg-[#EEF6E2] text-[#315C32] group-hover:bg-[#315C32] group-hover:text-[#8DBF45] flex items-center justify-center transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#172318] group-hover:text-[#315C32]">
                    {meta[lang]}
                  </h3>
                  <p className="text-xs text-[#5A6B5C] mt-1 leading-relaxed">
                    {lang === 'vi' ? meta.descVi : meta.descEn}
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315C32] pt-2 border-t border-[#F1F3EE]">
                <span>{lang === 'vi' ? 'Mở phân hệ' : 'Open module'}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          );
        })}

        {isAdmin && (
          <button
            type="button"
            onClick={() => onSelectTab('accounts')}
            className="group bg-white border border-[#E2E6DF] hover:border-[#315C32] rounded-xl p-5 text-left transition-all hover:shadow-sm flex flex-col justify-between gap-4 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#EEF6E2] text-[#315C32] group-hover:bg-[#315C32] group-hover:text-[#8DBF45] flex items-center justify-center transition-colors">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#172318] group-hover:text-[#315C32]">
                  {t.accountMgmt}
                </h3>
                <p className="text-xs text-[#5A6B5C] mt-1 leading-relaxed">
                  {lang === 'vi'
                    ? 'Quản lý Quản trị viên, nhân viên nội bộ, phân quyền phân hệ và chuyển giao quyền Admin chính.'
                    : 'Manage administrators, internal staff accounts, module permissions, and primary admin transfer.'}
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315C32] pt-2 border-t border-[#F1F3EE]">
              <span>{lang === 'vi' ? 'Mở quản lý tài khoản' : 'Open account management'}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        )}
      </div>
    </div>
  );
};
