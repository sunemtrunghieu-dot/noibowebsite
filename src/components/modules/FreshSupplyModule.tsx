import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, Edit3, Trash2, MapPin, Phone, Sprout, Scale } from 'lucide-react';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  limit,
  orderBy,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { useApp } from '../../context/AppContext';
import { formatVnd, formatNumber } from '../../i18n';
import { FIELD_LIMITS, type FreshSupplier, type SupplierSourceType } from '../../types';

const SOURCE_TYPE_LABELS: Record<SupplierSourceType, { vi: string; en: string }> = {
  orchard: { vi: 'Nhà vườn', en: 'Orchard' },
  cooperative: { vi: 'Hợp tác xã', en: 'Cooperative' },
  vietgap_farm: { vi: 'Trang trại VietGAP', en: 'VietGAP Farm' },
  collection_depot: { vi: 'Vựa thu mua', en: 'Collection Depot' },
};

interface FreshSupplyModuleProps {
  embedded?: boolean;
  onLogBatchForSupplier?: (supplier: FreshSupplier) => void;
}

export const FreshSupplyModule: React.FC<FreshSupplyModuleProps> = ({
  embedded = false,
  onLogBatchForSupplier,
}) => {
  const { lang, t, firebaseUser, isAdmin } = useApp();
  const [suppliers, setSuppliers] = useState<FreshSupplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [fruitFilter, setFruitFilter] = useState('all');
  const [provinceFilter, setProvinceFilter] = useState('all');
  const [maxPriceFilter, setMaxPriceFilter] = useState('');

  // Modal Form
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FreshSupplier | null>(null);
  const [name, setName] = useState('');
  const [sourceType, setSourceType] = useState<SupplierSourceType>('vietgap_farm');
  const [fruitTypesText, setFruitTypesText] = useState('');
  const [province, setProvince] = useState('');
  const [address, setAddress] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [expectedPriceVnd, setExpectedPriceVnd] = useState('');
  const [monthlyCapacityKg, setMonthlyCapacityKg] = useState('');
  const [certification, setCertification] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'fresh_suppliers'), orderBy('updatedAt', 'desc'), limit(200));
      const snap = await getDocs(q);
      setSuppliers(snap.docs.map((d) => ({ ...(d.data() as Omit<FreshSupplier, 'id'>), id: d.id })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'fresh_suppliers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const allFruits = useMemo(() => {
    const set = new Set<string>();
    suppliers.forEach((s) => s.fruitTypes.forEach((f) => set.add(f)));
    return Array.from(set).sort();
  }, [suppliers]);

  const allProvinces = useMemo(() => {
    const set = new Set<string>();
    suppliers.forEach((s) => s.province && set.add(s.province));
    return Array.from(set).sort();
  }, [suppliers]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const maxP = maxPriceFilter ? Number(maxPriceFilter) : Infinity;
    return suppliers.filter((s) => {
      if (fruitFilter !== 'all' && !s.fruitTypes.includes(fruitFilter)) return false;
      if (provinceFilter !== 'all' && s.province !== provinceFilter) return false;
      if (!Number.isNaN(maxP) && s.expectedPriceVnd > maxP) return false;
      if (q) {
        const hay = `${s.name} ${s.contactPerson} ${s.phone} ${s.province} ${s.fruitTypes.join(' ')} ${s.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [suppliers, searchTerm, fruitFilter, provinceFilter, maxPriceFilter]);

  const openModal = (item?: FreshSupplier) => {
    if (item) {
      setEditing(item);
      setName(item.name);
      setSourceType(item.sourceType);
      setFruitTypesText(item.fruitTypes.join(', '));
      setProvince(item.province);
      setAddress(item.address);
      setContactPerson(item.contactPerson);
      setPhone(item.phone);
      setExpectedPriceVnd(String(item.expectedPriceVnd));
      setMonthlyCapacityKg(String(item.monthlyCapacityKg));
      setCertification(item.certification);
      setNotes(item.notes);
    } else {
      setEditing(null);
      setName('');
      setSourceType('vietgap_farm');
      setFruitTypesText('');
      setProvince('');
      setAddress('');
      setContactPerson('');
      setPhone('');
      setExpectedPriceVnd('');
      setMonthlyCapacityKg('');
      setCertification('');
      setNotes('');
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const fruitList = fruitTypesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (fruitList.length === 0) return;

    setSaving(true);
    try {
      const payload = {
        name: name.trim().slice(0, FIELD_LIMITS.name),
        sourceType,
        fruitTypes: fruitList,
        province: province.trim().slice(0, FIELD_LIMITS.province),
        address: address.trim().slice(0, FIELD_LIMITS.address),
        contactPerson: contactPerson.trim().slice(0, FIELD_LIMITS.displayName),
        phone: phone.trim().slice(0, FIELD_LIMITS.phone),
        expectedPriceVnd: Math.max(0, Number(expectedPriceVnd) || 0),
        monthlyCapacityKg: Math.max(0, Number(monthlyCapacityKg) || 0),
        certification: certification.trim().slice(0, FIELD_LIMITS.certification),
        notes: notes.trim().slice(0, FIELD_LIMITS.notes),
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, 'fresh_suppliers', editing.id), payload);
      } else {
        await addDoc(collection(db, 'fresh_suppliers'), {
          ...payload,
          createdAt: serverTimestamp(),
          createdBy: firebaseUser.uid,
        });
      }
      setModalOpen(false);
      await loadSuppliers();
    } catch (err) {
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'fresh_suppliers');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteDoc(doc(db, 'fresh_suppliers', id));
      await loadSuppliers();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `fresh_suppliers/${id}`);
    }
  };

  const handleSeedSamples = async () => {
    if (!firebaseUser || suppliers.length > 0) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      const samples = [
        {
          name: 'HTX Xoài Cát Hòa Lộc Mỹ Xương',
          sourceType: 'cooperative',
          fruitTypes: ['Xoài Cát Hòa Lộc', 'Xoài Keo'],
          province: 'Đồng Tháp',
          address: 'Xã Mỹ Xương, Huyện Cao Lãnh, Đồng Tháp',
          contactPerson: 'Ông Trần Minh Hải',
          phone: '0913 789 456',
          expectedPriceVnd: 22000,
          monthlyCapacityKg: 35000,
          certification: 'VietGAP',
          notes: 'Giao hàng ổn định quanh năm, độ Brix đạt chuẩn xuất khẩu.',
        },
        {
          name: 'Trang trại VietGAP Thanh Long Hàm Thuận Nam',
          sourceType: 'vietgap_farm',
          fruitTypes: ['Thanh long ruột đỏ'],
          province: 'Bình Thuận',
          address: 'Xã Hàm Mỹ, Huyện Hàm Thuận Nam, Bình Thuận',
          contactPerson: 'Bà Lê Thị Ngọc',
          phone: '0909 452 118',
          expectedPriceVnd: 14500,
          monthlyCapacityKg: 42000,
          certification: 'VietGAP · GlobalGAP',
          notes: 'Chuyên thanh long ruột đỏ size đồng đều, thu hoạch theo lịch đặt.',
        },
        {
          name: 'Vựa Thu Mua Khóm Tân Phước',
          sourceType: 'collection_depot',
          fruitTypes: ['Dứa / Thơm Queen', 'Mít Thái'],
          province: 'Tiền Giang',
          address: 'Thị trấn Mỹ Phước, Huyện Tân Phước, Tiền Giang',
          contactPerson: 'Anh Võ Thanh Tùng',
          phone: '0987 611 234',
          expectedPriceVnd: 11000,
          monthlyCapacityKg: 50000,
          certification: 'Truy xuất nguồn gốc nội địa',
          notes: 'Gần nhà máy Mỹ Tho, xe tải giao trong ngày.',
        },
      ];
      for (const s of samples) {
        const ref = doc(collection(db, 'fresh_suppliers'));
        batch.set(ref, {
          ...s,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: firebaseUser.uid,
        });
      }
      await batch.commit();
      await loadSuppliers();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'fresh_suppliers');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {embedded ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[#5A6B5C]">
            {lang === 'vi'
              ? 'Danh bạ nhà vườn, hợp tác xã, trang trại VietGAP và vựa cung ứng dài hạn.'
              : 'Directory of partner orchards, cooperatives, VietGAP farms, and wholesale depots.'}
          </p>
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'vi' ? 'Thêm nguồn cung ứng' : t.addNew}</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#172318]">
              {lang === 'vi' ? 'Nguồn cung ứng trái cây tươi' : 'Fresh Fruit Supply Sources'}
            </h2>
            <p className="text-sm text-[#5A6B5C] mt-0.5">
              {lang === 'vi'
                ? 'Danh bạ nhà vườn, hợp tác xã, trang trại VietGAP và vựa thu mua nguyên liệu.'
                : 'Directory of partner orchards, cooperatives, VietGAP farms, and wholesale depots.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addNew}</span>
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E6DF] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5A6B5C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.search}
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
          />
        </div>
        <select
          value={fruitFilter}
          onChange={(e) => setFruitFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
        >
          <option value="all">{lang === 'vi' ? 'Tất cả loại trái cây' : 'All Fruit Types'}</option>
          {allFruits.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <select
          value={provinceFilter}
          onChange={(e) => setProvinceFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
        >
          <option value="all">{lang === 'vi' ? 'Tất cả tỉnh thành' : 'All Provinces'}</option>
          {allProvinces.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <input
          type="number"
          min={0}
          value={maxPriceFilter}
          onChange={(e) => setMaxPriceFilter(e.target.value)}
          placeholder={lang === 'vi' ? 'Giá dự kiến tối đa (VNĐ/kg)' : 'Max expected price (VND/kg)'}
          className="px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#5A6B5C]">{t.loading}</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Sprout className="w-8 h-8 text-[#5A6B5C] mx-auto" />
            <div className="font-display font-bold text-base text-[#172318]">{t.emptyTitle}</div>
            <p className="text-sm text-[#5A6B5C] max-w-md mx-auto">{t.emptyDesc}</p>
            {suppliers.length === 0 && isAdmin && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedSamples}
                className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#315C32] text-[#315C32] text-xs font-semibold hover:bg-[#EEF6E2] cursor-pointer"
              >
                <span>{seeding ? t.seeding : t.seedSampleBtn}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFBF9] border-b border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C]">
                  <th className="py-3 px-5">{lang === 'vi' ? 'Đơn vị cung ứng' : 'Supplier'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Loại trái cây' : 'Fruits'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Tỉnh thành & Liên hệ' : 'Province & Contact'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Giá dự kiến' : 'Expected Price'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Sản lượng/tháng' : 'Monthly Cap.'}</th>
                  <th className="py-3 px-5 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6DF] text-sm">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAFBF9]/80">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#172318]">{s.name}</div>
                      <div className="text-xs text-[#5A6B5C] mt-0.5">
                        {SOURCE_TYPE_LABELS[s.sourceType][lang]}
                        {s.certification ? ` · ${s.certification}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#172318] max-w-[220px]">
                      {s.fruitTypes.join(', ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="flex items-center gap-1.5 font-medium text-[#172318]">
                        <MapPin className="w-3.5 h-3.5 text-[#315C32] shrink-0" />
                        <span>{s.province}</span>
                      </div>
                      {s.address && (
                        <div className="text-[#5A6B5C] mt-0.5 truncate max-w-[220px]" title={s.address}>
                          {s.address}
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 text-[#5A6B5C] mt-0.5 font-mono-num">
                        <Phone className="w-3 h-3 shrink-0" />
                        <span>{s.contactPerson} · {s.phone}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#315C32] whitespace-nowrap">
                      {formatVnd(s.expectedPriceVnd, lang)}/kg
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#172318] whitespace-nowrap">
                      {formatNumber(s.monthlyCapacityKg)} kg
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onLogBatchForSupplier && (
                          <button
                            type="button"
                            onClick={() => onLogBatchForSupplier(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#315C32]/30 bg-[#EEF6E2]/60 text-[#315C32] text-xs font-semibold hover:bg-[#315C32] hover:text-white transition-colors cursor-pointer"
                            title={lang === 'vi' ? 'Ghi nhận lô thu mua từ NCC này' : 'Log procurement batch from this supplier'}
                          >
                            <Scale className="w-3.5 h-3.5" />
                            <span>{lang === 'vi' ? 'Thu mua' : 'Log Batch'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openModal(s)}
                          className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-[#315C32] cursor-pointer"
                          title={t.edit}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s.id)}
                          className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-red-700 cursor-pointer"
                          title={t.delete}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <h3 className="font-display text-lg font-bold text-[#172318]">
                {editing
                  ? lang === 'vi'
                    ? 'Cập nhật nguồn cung ứng'
                    : 'Update Supply Source'
                  : lang === 'vi'
                  ? 'Thêm nguồn cung ứng mới'
                  : 'Add Fresh Fruit Supplier'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-xs font-semibold text-[#5A6B5C] cursor-pointer"
              >
                {t.close}
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Tên nhà vườn / HTX / Vựa' : 'Supplier Name'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.name}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Loại hình cung ứng' : 'Source Type'}
                  </label>
                  <select
                    value={sourceType}
                    onChange={(e) => setSourceType(e.target.value as SupplierSourceType)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                  >
                    {(Object.keys(SOURCE_TYPE_LABELS) as SupplierSourceType[]).map((k) => (
                      <option key={k} value={k}>
                        {SOURCE_TYPE_LABELS[k][lang]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Loại trái cây (ngăn cách dấu phẩy)' : 'Fruit Types (comma separated)'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={fruitTypesText}
                    onChange={(e) => setFruitTypesText(e.target.value)}
                    placeholder="Xoài Cát, Thanh long đỏ"
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Tỉnh / Thành phố' : 'Province'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.province}
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="Tiền Giang"
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Địa chỉ chi tiết' : 'Address'}
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.address}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Người liên hệ' : 'Contact Person'}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.displayName}
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Số điện thoại' : 'Phone'}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.phone}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Chứng nhận' : 'Certification'}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.certification}
                    value={certification}
                    onChange={(e) => setCertification(e.target.value)}
                    placeholder="VietGAP / GlobalGAP"
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Giá dự kiến (VNĐ/kg)' : 'Expected Price (VND/kg)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={expectedPriceVnd}
                    onChange={(e) => setExpectedPriceVnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Sản lượng ước tính (kg/tháng)' : 'Monthly Capacity (kg)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={monthlyCapacityKg}
                    onChange={(e) => setMonthlyCapacityKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">{t.notes}</label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.notes}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E6DF]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? t.loading : editing ? t.save : t.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
