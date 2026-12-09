import React, { useState, useEffect } from 'react';
import { Building2, Save, Check } from 'lucide-react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { useApp } from '../../context/AppContext';
import { FIELD_LIMITS, type CompanyProfile } from '../../types';

export const CompanyInfoModule: React.FC = () => {
  const { lang, t, firebaseUser, refreshCompanyProfile } = useApp();

  const [companyName, setCompanyName] = useState('Công ty TNHH Lê Trung Thiên');
  const [companyNameEn, setCompanyNameEn] = useState('Le Trung Thien Co., Ltd.');
  const [slogan, setSlogan] = useState('Tinh hoa trái cây sấy dẻo tự nhiên Việt Nam');
  const [sloganEn, setSloganEn] = useState('Authentic Natural Soft-Dried Fruits of Vietnam');
  const [address, setAddress] = useState('');
  const [addressEn, setAddressEn] = useState('');
  const [phone, setPhone] = useState('');
  const [zalo, setZalo] = useState('');
  const [email, setEmail] = useState('');
  const [facebook, setFacebook] = useState('');
  const [workingHours, setWorkingHours] = useState('');
  const [workingHoursEn, setWorkingHoursEn] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, 'company_profile', 'main'));
        if (snap.exists() && active) {
          const d = snap.data() as CompanyProfile;
          setCompanyName(d.companyName || '');
          setCompanyNameEn(d.companyNameEn || '');
          setSlogan(d.slogan || '');
          setSloganEn(d.sloganEn || '');
          setAddress(d.address || '');
          setAddressEn(d.addressEn || '');
          setPhone(d.phone || '');
          setZalo(d.zalo || '');
          setEmail(d.email || '');
          setFacebook(d.facebook || '');
          setWorkingHours(d.workingHours || '');
          setWorkingHoursEn(d.workingHoursEn || '');
          setTaxCode(d.taxCode || '');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'company_profile/main');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    setSavedOk(false);
    try {
      await setDoc(doc(db, 'company_profile', 'main'), {
        companyName: companyName.trim().slice(0, FIELD_LIMITS.companyName),
        companyNameEn: companyNameEn.trim().slice(0, FIELD_LIMITS.companyName),
        slogan: slogan.trim().slice(0, FIELD_LIMITS.slogan),
        sloganEn: sloganEn.trim().slice(0, FIELD_LIMITS.slogan),
        address: address.trim().slice(0, FIELD_LIMITS.companyAddress),
        addressEn: addressEn.trim().slice(0, FIELD_LIMITS.companyAddress),
        phone: phone.trim().slice(0, 40),
        zalo: zalo.trim().slice(0, 60),
        email: email.trim().slice(0, FIELD_LIMITS.email),
        facebook: facebook.trim().slice(0, 250),
        workingHours: workingHours.trim().slice(0, 150),
        workingHoursEn: workingHoursEn.trim().slice(0, 150),
        taxCode: taxCode.trim().slice(0, 40),
        updatedAt: serverTimestamp(),
        updatedBy: firebaseUser.uid,
      });
      await refreshCompanyProfile();
      setSavedOk(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'company_profile/main');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E2E6DF] rounded-xl p-10 text-center text-sm text-[#5A6B5C]">
        {t.loading}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-xl font-bold text-[#172318]">
          {lang === 'vi' ? 'Thông tin Công ty TNHH Lê Trung Thiên' : 'Company Profile & Contact Details'}
        </h2>
        <p className="text-sm text-[#5A6B5C] mt-0.5">
          {lang === 'vi'
            ? 'Cập nhật thông tin pháp nhân, slogan, địa chỉ nhà máy/văn phòng và kênh liên hệ chính thức.'
            : 'Edit corporate name, slogan, factory address, phone, Zalo, email, Facebook, and working hours.'}
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#E2E6DF] rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#315C32] pb-3 border-b border-[#E2E6DF]">
          <Building2 className="w-4 h-4" />
          <span>{lang === 'vi' ? 'Hồ sơ doanh nghiệp song ngữ' : 'Bilingual Corporate Profile'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Tên công ty (Tiếng Việt)' : 'Company Name (Vietnamese)'} *
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.companyName}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Tên công ty (Tiếng Anh)' : 'Company Name (English)'}
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.companyName}
              value={companyNameEn}
              onChange={(e) => setCompanyNameEn(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Slogan (Tiếng Việt)' : 'Slogan (Vietnamese)'}
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.slogan}
              value={slogan}
              onChange={(e) => setSlogan(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Slogan (Tiếng Anh)' : 'Slogan (English)'}
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.slogan}
              value={sloganEn}
              onChange={(e) => setSloganEn(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Địa chỉ (Tiếng Việt)' : 'Address (Vietnamese)'}
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.companyAddress}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Địa chỉ (Tiếng Anh)' : 'Address (English)'}
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.companyAddress}
              value={addressEn}
              onChange={(e) => setAddressEn(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Số điện thoại' : 'Phone'}
            </label>
            <input
              type="text"
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">Zalo</label>
            <input
              type="text"
              maxLength={60}
              value={zalo}
              onChange={(e) => setZalo(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Mã số thuế' : 'Tax ID'}
            </label>
            <input
              type="text"
              maxLength={40}
              value={taxCode}
              onChange={(e) => setTaxCode(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">Email</label>
            <input
              type="email"
              maxLength={FIELD_LIMITS.email}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">Facebook</label>
            <input
              type="text"
              maxLength={250}
              value={facebook}
              onChange={(e) => setFacebook(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Giờ làm việc (Tiếng Việt)' : 'Working Hours (Vietnamese)'}
            </label>
            <input
              type="text"
              maxLength={150}
              value={workingHours}
              onChange={(e) => setWorkingHours(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">
              {lang === 'vi' ? 'Giờ làm việc (Tiếng Anh)' : 'Working Hours (English)'}
            </label>
            <input
              type="text"
              maxLength={150}
              value={workingHoursEn}
              onChange={(e) => setWorkingHoursEn(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-[#E2E6DF]">
          <div className="text-xs font-semibold text-[#315C32] flex items-center gap-1.5">
            {savedOk && (
              <>
                <Check className="w-4 h-4" />
                <span>{t.savedSuccess}</span>
              </>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? t.loading : t.save}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
