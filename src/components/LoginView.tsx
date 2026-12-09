import React, { useState } from 'react';
import { Lock, LogIn, ShieldCheck, KeyRound, AlertCircle, Globe } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ORCHARD_BANNER_URL, COMPANY_LOGO_URL } from '../types';

export const LoginView: React.FC = () => {
  const { lang, setLang, t, signInWithGoogle, signInInternal, authError, clearAuthError } = useApp();
  const [mode, setMode] = useState<'google' | 'internal'>('google');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleGoogleLogin = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      // handled in context
    } finally {
      setBusy(false);
    }
  };

  const handleInternalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setBusy(true);
    try {
      await signInInternal(username, password);
    } catch {
      // handled in context
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F5] flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-5xl bg-white border border-[#E2E6DF] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Editorial Brand Panel */}
        <div className="lg:col-span-6 relative bg-[#315C32] text-white flex flex-col justify-between min-h-[300px] lg:min-h-[600px] overflow-hidden">
          <img
            src={ORCHARD_BANNER_URL}
            alt="Le Trung Thien Tropical Fruit Orchard"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1D3B1E]/95 via-[#315C32]/75 to-[#315C32]/65" />

          <div className="relative z-10 p-8 lg:p-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src={COMPANY_LOGO_URL}
                alt="Logo Công ty TNHH Lê Trung Thiên"
                className="w-11 h-11 rounded-full object-cover bg-white p-0.5 shrink-0 shadow-xs"
              />
              <span className="font-display font-bold text-lg tracking-tight whitespace-nowrap">
                {t.companyFull}
              </span>
            </div>
          </div>

          <div className="relative z-10 p-8 lg:p-10 space-y-5">
            <p className="text-xs font-medium text-[#C8E89A] tracking-wide">
              {lang === 'vi' ? 'Trái cây sấy dẻo tự nhiên · Điều hành nội bộ' : 'Natural Soft-Dried Fruits · Internal Operations'}
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-bold leading-tight text-balance">
              {t.portalTitle}
            </h1>
            <p className="text-sm text-white/85 leading-relaxed max-w-md">
              {t.portalSubtitle}. {t.restrictedNotice}
            </p>

            <div className="pt-4 border-t border-white/15 grid grid-cols-2 gap-4 text-xs text-white/80">
              <div>
                <div className="font-semibold text-white">
                  {lang === 'vi' ? 'Chuỗi cung ứng & Thu mua' : 'Supply & Procurement'}
                </div>
                <div className="mt-0.5 text-white/75">
                  {lang === 'vi' ? 'Nhà vườn, VietGAP & Lô nguyên liệu' : 'Orchards, VietGAP & Fresh Batches'}
                </div>
              </div>
              <div>
                <div className="font-semibold text-white">
                  {lang === 'vi' ? 'Giá thành & Báo giá Sales' : 'Costing & Sales Quotes'}
                </div>
                <div className="mt-0.5 text-white/75">
                  {lang === 'vi' ? 'Định giá nội bộ & Lợi nhuận sỉ/XK' : 'Internal Pricing & Export Margin'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sign-In Panel */}
        <div className="lg:col-span-6 p-8 lg:p-12 flex flex-col justify-between bg-white">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-[#5A6B5C]">
              <ShieldCheck className="w-4 h-4 text-[#315C32]" />
              <span>{lang === 'vi' ? 'Xác thực bảo mật Firebase' : 'Secured by Firebase Auth'}</span>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F1F3EE] rounded-lg border border-[#E2E6DF]">
              <Globe className="w-3.5 h-3.5 text-[#5A6B5C] ml-1.5" />
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  lang === 'vi' ? 'bg-white text-[#172318] shadow-xs' : 'text-[#5A6B5C] hover:text-[#172318]'
                }`}
              >
                Tiếng Việt
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  lang === 'en' ? 'bg-white text-[#172318] shadow-xs' : 'text-[#5A6B5C] hover:text-[#172318]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div className="my-8 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#172318]">
                {lang === 'vi' ? 'Đăng nhập hệ thống' : 'Portal Sign In'}
              </h2>
              <p className="text-sm text-[#5A6B5C] mt-1">
                {lang === 'vi'
                  ? 'Chọn phương thức đăng nhập dành cho Quản trị viên hoặc Nhân sự.'
                  : 'Choose your sign-in method for Administrators or Internal Staff.'}
              </p>
            </div>

            {/* Method Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F3EE] rounded-lg border border-[#E2E6DF]">
              <button
                type="button"
                onClick={() => {
                  setMode('google');
                  clearAuthError();
                }}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'google'
                    ? 'bg-white text-[#315C32] shadow-xs'
                    : 'text-[#5A6B5C] hover:text-[#172318]'
                }`}
              >
                {t.signInGoogleTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('internal');
                  clearAuthError();
                }}
                className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'internal'
                    ? 'bg-white text-[#315C32] shadow-xs'
                    : 'text-[#5A6B5C] hover:text-[#172318]'
                }`}
              >
                {t.signInInternalTab}
              </button>
            </div>

            {authError && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{authError}</span>
              </div>
            )}

            {mode === 'google' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#F7F8F5] border border-[#E2E6DF] text-xs text-[#5A6B5C] leading-relaxed">
                  {lang === 'vi'
                    ? 'Dành cho Quản trị viên chính, Quản trị viên và Nhân sự sử dụng tài khoản Google đã được cấp quyền.'
                    : 'For Primary Administrators, Admins, and Staff using pre-authorized Google accounts.'}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleLogin}
                  className="w-full flex items-center justify-center gap-3 px-5 py-3 rounded-xl bg-[#315C32] hover:bg-[#244625] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{busy ? t.signingIn : t.signInGoogle}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleInternalLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1.5">
                    {t.usernameLabel}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#5A6B5C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t.usernamePlaceholder}
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32] focus:ring-2 focus:ring-[#315C32]/15"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1.5">
                    {t.passwordLabel}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#5A6B5C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32] focus:ring-2 focus:ring-[#315C32]/15"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#315C32] hover:bg-[#244625] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{busy ? t.signingIn : t.signInBtn}</span>
                </button>
              </form>
            )}
          </div>

          <div className="pt-4 border-t border-[#E2E6DF] text-xs text-[#5A6B5C]">
            © {new Date().getFullYear()} {t.companyFull}
          </div>
        </div>
      </div>
    </div>
  );
};
