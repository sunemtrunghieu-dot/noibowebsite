import React from 'react';
import { ShieldAlert, LogOut, RefreshCw, Globe } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { COMPANY_LOGO_URL } from '../types';

export const UnauthorizedView: React.FC = () => {
  const { lang, setLang, t, firebaseUser, signOutUser, refreshAuthProfile } = useApp();

  return (
    <div className="min-h-screen bg-[#F7F8F5] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-[#E2E6DF] rounded-2xl p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={COMPANY_LOGO_URL}
              alt="Logo Công ty TNHH Lê Trung Thiên"
              className="w-10 h-10 rounded-full object-cover bg-white shrink-0"
            />
            <span className="font-display font-bold text-sm text-[#172318]">{t.companyFull}</span>
          </div>
          <button
            type="button"
            onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E2E6DF] rounded-lg text-[#5A6B5C] hover:text-[#172318]"
          >
            <Globe className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'EN' : 'VI'}
          </button>
        </div>

        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <h1 className="font-display text-base font-bold text-amber-950">{t.noAccessTitle}</h1>
            <p className="text-sm text-amber-900/90 mt-1 leading-relaxed">{t.noAccessDesc}</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#F7F8F5] border border-[#E2E6DF] space-y-1.5">
          <div className="text-xs font-semibold text-[#5A6B5C]">{t.currentEmail}</div>
          <div className="text-sm font-mono-num font-semibold text-[#172318] break-all">
            {firebaseUser?.email || firebaseUser?.uid}
          </div>
          <p className="text-xs text-[#5A6B5C] pt-1">{t.contactAdminHint}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={refreshAuthProfile}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#315C32] text-white text-sm font-semibold hover:bg-[#244625] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{lang === 'vi' ? 'Kiểm tra lại quyền' : 'Recheck Access'}</span>
          </button>
          <button
            type="button"
            onClick={signOutUser}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E6DF] bg-white text-[#172318] text-sm font-semibold hover:bg-[#F7F8F5] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
