import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, Edit3, Trash2, Scale, Phone, MapPin } from 'lucide-react';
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
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { useApp } from '../../context/AppContext';
import { formatVnd, formatNumber } from '../../i18n';
import {
  FIELD_LIMITS,
  type FreshSupplier,
  type PaymentStatus,
  type ProcurementBatch,
  type QualityGrade,
} from '../../types';

interface ProcurementModuleProps {
  embedded?: boolean;
  prefillSupplier?: FreshSupplier | null;
  onConsumePrefill?: () => void;
}

export const ProcurementModule: React.FC<ProcurementModuleProps> = ({
  embedded = false,
  prefillSupplier,
  onConsumePrefill,
}) => {
  const { lang, t, firebaseUser, hasPermission } = useApp();
  const [batches, setBatches] = useState<ProcurementBatch[]>([]);
  const [suppliers, setSuppliers] = useState<FreshSupplier[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [fruitFilter, setFruitFilter] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [seeding, setSeeding] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProcurementBatch | null>(null);
  const [batchCode, setBatchCode] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [fruitType, setFruitType] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [unitPriceVnd, setUnitPriceVnd] = useState('');
  const [qualityGrade, setQualityGrade] = useState<QualityGrade>('A');
  const [qualityNotes, setQualityNotes] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('pending');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const batchSnap = await getDocs(
        query(collection(db, 'procurement_batches'), orderBy('purchaseDate', 'desc'), limit(200))
      );
      setBatches(batchSnap.docs.map((d) => ({ ...(d.data() as Omit<ProcurementBatch, 'id'>), id: d.id })));

      if (hasPermission('fresh_supply')) {
        const supSnap = await getDocs(query(collection(db, 'fresh_suppliers'), limit(100)));
        setSuppliers(supSnap.docs.map((d) => ({ ...(d.data() as Omit<FreshSupplier, 'id'>), id: d.id })));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'procurement_batches');
    } finally {
      setLoading(false);
    }
  }, [hasPermission]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!prefillSupplier) return;
    setEditing(null);
    setBatchCode(
      `TM-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(10 + Math.random() * 89)}`
    );
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setSupplierId(prefillSupplier.id);
    setSupplierName(prefillSupplier.name);
    setPhone(prefillSupplier.phone || '');
    setLocation([prefillSupplier.address, prefillSupplier.province].filter(Boolean).join(', '));
    setFruitType(prefillSupplier.fruitTypes[0] || '');
    setWeightKg('');
    setUnitPriceVnd(prefillSupplier.expectedPriceVnd > 0 ? String(prefillSupplier.expectedPriceVnd) : '');
    setQualityGrade('A');
    setQualityNotes('');
    setPaymentStatus('pending');
    setModalOpen(true);
    onConsumePrefill?.();
  }, [prefillSupplier, onConsumePrefill]);

  const fruitTypes = useMemo(() => {
    const set = new Set<string>();
    batches.forEach((b) => b.fruitType && set.add(b.fruitType));
    return Array.from(set).sort();
  }, [batches]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return batches.filter((b) => {
      if (fruitFilter !== 'all' && b.fruitType !== fruitFilter) return false;
      if (gradeFilter !== 'all' && b.qualityGrade !== gradeFilter) return false;
      if (paymentFilter !== 'all' && b.paymentStatus !== paymentFilter) return false;
      if (q) {
        const hay = `${b.batchCode} ${b.fruitType} ${b.supplierName} ${b.phone || ''} ${b.location || ''} ${b.qualityNotes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [batches, searchTerm, fruitFilter, gradeFilter, paymentFilter]);

  const summary = useMemo(() => {
    const totalKg = filtered.reduce((acc, b) => acc + (b.weightKg || 0), 0);
    const totalAmount = filtered.reduce((acc, b) => acc + (b.totalAmountVnd || 0), 0);
    const avgPrice = totalKg > 0 ? totalAmount / totalKg : 0;
    const pendingCount = filtered.filter((b) => b.paymentStatus === 'pending').length;
    return { totalKg, totalAmount, avgPrice, pendingCount };
  }, [filtered]);

  const openModal = (item?: ProcurementBatch) => {
    if (item) {
      setEditing(item);
      setBatchCode(item.batchCode);
      setPurchaseDate(item.purchaseDate);
      setFruitType(item.fruitType);
      setSupplierId(item.supplierId);
      setSupplierName(item.supplierName);
      setPhone(item.phone || '');
      setLocation(item.location || '');
      setWeightKg(String(item.weightKg));
      setUnitPriceVnd(String(item.unitPriceVnd));
      setQualityGrade(item.qualityGrade);
      setQualityNotes(item.qualityNotes);
      setPaymentStatus(item.paymentStatus);
    } else {
      setEditing(null);
      setBatchCode(`TM-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(10 + Math.random() * 89)}`);
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setFruitType('');
      setSupplierId('');
      setSupplierName('');
      setPhone('');
      setLocation('');
      setWeightKg('');
      setUnitPriceVnd('');
      setQualityGrade('A');
      setQualityNotes('');
      setPaymentStatus('pending');
    }
    setModalOpen(true);
  };

  const handleSelectSupplier = (id: string) => {
    setSupplierId(id);
    const found = suppliers.find((s) => s.id === id);
    if (found) {
      setSupplierName(found.name);
      if (found.phone) setPhone(found.phone);
      const loc = [found.address, found.province].filter(Boolean).join(', ');
      if (loc) setLocation(loc);
      if (!fruitType && found.fruitTypes.length > 0) setFruitType(found.fruitTypes[0]);
      if (!unitPriceVnd && found.expectedPriceVnd > 0) setUnitPriceVnd(String(found.expectedPriceVnd));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    const w = Math.max(0, Number(weightKg) || 0);
    const p = Math.max(0, Number(unitPriceVnd) || 0);

    try {
      const payload = {
        batchCode: batchCode.trim().slice(0, FIELD_LIMITS.batchCode),
        purchaseDate: purchaseDate.slice(0, 20),
        fruitType: fruitType.trim().slice(0, 80),
        supplierId: supplierId.slice(0, 128),
        supplierName: supplierName.trim().slice(0, FIELD_LIMITS.name),
        phone: phone.trim().slice(0, FIELD_LIMITS.phone),
        location: location.trim().slice(0, FIELD_LIMITS.address),
        weightKg: w,
        unitPriceVnd: p,
        totalAmountVnd: Math.round(w * p),
        qualityGrade,
        qualityNotes: qualityNotes.trim().slice(0, FIELD_LIMITS.notes),
        paymentStatus,
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, 'procurement_batches', editing.id), payload);
      } else {
        await addDoc(collection(db, 'procurement_batches'), {
          ...payload,
          createdAt: serverTimestamp(),
          createdBy: firebaseUser.uid,
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'procurement_batches');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePayment = async (batch: ProcurementBatch) => {
    const nextStatus: PaymentStatus = batch.paymentStatus === 'paid' ? 'pending' : 'paid';
    try {
      await updateDoc(doc(db, 'procurement_batches', batch.id), {
        paymentStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `procurement_batches/${batch.id}`);
    }
  };

  const handleSeedSamples = async () => {
    if (!firebaseUser || batches.length > 0) return;
    setSeeding(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const samples = [
        {
          batchCode: 'TM-2612-01',
          purchaseDate: today,
          fruitType: 'Xoài Cát Hòa Lộc',
          supplierId: suppliers[0]?.id || '',
          supplierName: suppliers[0]?.name || 'HTX Xoài Cát Hòa Lộc Mỹ Xương',
          phone: suppliers[0]?.phone || '0913 789 456',
          location: suppliers[0] ? [suppliers[0].address, suppliers[0].province].filter(Boolean).join(', ') : 'Xã Mỹ Xương, Cao Lãnh, Đồng Tháp',
          weightKg: 2400,
          unitPriceVnd: 22500,
          totalAmountVnd: 54000000,
          qualityGrade: 'A' as QualityGrade,
          qualityNotes: 'Độ chín 85%, Brix 16.5°, ít xơ, đạt chuẩn sấy dẻo xuất khẩu.',
          paymentStatus: 'paid' as PaymentStatus,
        },
        {
          batchCode: 'TM-2612-02',
          purchaseDate: today,
          fruitType: 'Thanh long ruột đỏ',
          supplierId: suppliers[1]?.id || '',
          supplierName: suppliers[1]?.name || 'Trang trại VietGAP Thanh Long Hàm Thuận Nam',
          phone: suppliers[1]?.phone || '0909 452 118',
          location: suppliers[1] ? [suppliers[1].address, suppliers[1].province].filter(Boolean).join(', ') : 'Xã Hàm Mỹ, Hàm Thuận Nam, Bình Thuận',
          weightKg: 3100,
          unitPriceVnd: 14500,
          totalAmountVnd: 44950000,
          qualityGrade: 'A' as QualityGrade,
          qualityNotes: 'Trái size 450-550g, màu đỏ đậm đồng đều, không dập.',
          paymentStatus: 'pending' as PaymentStatus,
        },
        {
          batchCode: 'TM-2612-03',
          purchaseDate: today,
          fruitType: 'Dứa / Thơm Queen',
          supplierId: suppliers[2]?.id || '',
          supplierName: suppliers[2]?.name || 'Vựa Thu Mua Khóm Tân Phước',
          phone: suppliers[2]?.phone || '0987 611 234',
          location: suppliers[2] ? [suppliers[2].address, suppliers[2].province].filter(Boolean).join(', ') : 'TT Mỹ Phước, Tân Phước, Tiền Giang',
          weightKg: 1850,
          unitPriceVnd: 11200,
          totalAmountVnd: 20720000,
          qualityGrade: 'B' as QualityGrade,
          qualityNotes: 'Mắt nông, vị ngọt thanh, độ ẩm tự nhiên tốt.',
          paymentStatus: 'pending' as PaymentStatus,
        },
      ];
      await Promise.all(
        samples.map((s) =>
          addDoc(collection(db, 'procurement_batches'), {
            ...s,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: firebaseUser.uid,
          })
        )
      );
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'procurement_batches');
    } finally {
      setSeeding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteDoc(doc(db, 'procurement_batches', id));
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `procurement_batches/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      {embedded ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[#5A6B5C]">
            {lang === 'vi'
              ? 'Nhật ký cân nhập nguyên liệu tươi theo từng mã lô, đơn giá chốt mua, chất lượng và thanh toán.'
              : 'Daily fresh fruit intake batch log with actual weight, unit purchase price, quality, and payment.'}
          </p>
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'vi' ? 'Ghi nhận lô thu mua' : 'Log Purchase Batch'}</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#172318]">
              {lang === 'vi' ? 'Thu mua trái cây & Giá thu mua' : 'Fruit Procurement & Purchase Pricing'}
            </h2>
            <p className="text-sm text-[#5A6B5C] mt-0.5">
              {lang === 'vi'
                ? 'Theo dõi các lô nhập nguyên liệu tươi, đơn giá thu mua và đánh giá chất lượng đầu vào.'
                : 'Track fresh fruit intake batches, unit purchase pricing, and incoming quality notes.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'vi' ? 'Ghi nhận lô thu mua' : 'Log Purchase Batch'}</span>
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
          <div className="text-xs text-[#5A6B5C]">{lang === 'vi' ? 'Tổng khối lượng tươi' : 'Total Fresh Volume'}</div>
          <div className="font-display text-xl font-bold font-mono-num text-[#172318] mt-1">
            {formatNumber(summary.totalKg)} kg
          </div>
        </div>
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
          <div className="text-xs text-[#5A6B5C]">{lang === 'vi' ? 'Tổng giá trị thu mua' : 'Total Purchase Spend'}</div>
          <div className="font-display text-xl font-bold font-mono-num text-[#315C32] mt-1">
            {formatVnd(summary.totalAmount, lang)}
          </div>
        </div>
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
          <div className="text-xs text-[#5A6B5C]">{lang === 'vi' ? 'Đơn giá bình quân' : 'Weighted Avg Price'}</div>
          <div className="font-display text-xl font-bold font-mono-num text-[#172318] mt-1">
            {formatVnd(summary.avgPrice, lang)}/kg
          </div>
        </div>
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
          <div className="text-xs text-[#5A6B5C]">{lang === 'vi' ? 'Lô chờ thanh toán' : 'Pending Payment'}</div>
          <div className="font-display text-xl font-bold font-mono-num text-amber-700 mt-1">
            {summary.pendingCount}
          </div>
        </div>
      </div>

      {/* Filters */}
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
          {fruitTypes.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
        >
          <option value="all">{lang === 'vi' ? 'Tất cả phân loại chất lượng' : 'All Quality Grades'}</option>
          <option value="A">{lang === 'vi' ? 'Loại A (Tuyển chọn)' : 'Grade A (Premium)'}</option>
          <option value="B">{lang === 'vi' ? 'Loại B (Tiêu chuẩn)' : 'Grade B (Standard)'}</option>
          <option value="C">{lang === 'vi' ? 'Loại C (Sơ chế)' : 'Grade C (Processing)'}</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
        >
          <option value="all">{lang === 'vi' ? 'Tất cả trạng thái thanh toán' : 'All Payment Statuses'}</option>
          <option value="paid">{lang === 'vi' ? 'Đã thanh toán' : 'Paid'}</option>
          <option value="pending">{lang === 'vi' ? 'Chờ thanh toán' : 'Pending'}</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#5A6B5C]">{t.loading}</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Scale className="w-8 h-8 text-[#5A6B5C] mx-auto" />
            <div className="font-display font-bold text-base text-[#172318]">{t.emptyTitle}</div>
            <p className="text-sm text-[#5A6B5C] max-w-md mx-auto">{t.emptyDesc}</p>
            {batches.length === 0 && (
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
                  <th className="py-3 px-5">{lang === 'vi' ? 'Mã lô & Ngày' : 'Batch & Date'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Nguyên liệu & NCC' : 'Fruit & Supplier'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Số ĐT & Địa điểm' : 'Phone & Location'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Khối lượng' : 'Weight'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Đơn giá' : 'Unit Price'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Thành tiền' : 'Total'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Chất lượng & TT' : 'Quality & Payment'}</th>
                  <th className="py-3 px-5 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6DF] text-sm">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FAFBF9]/80">
                    <td className="py-3.5 px-5">
                      <div className="font-mono-num font-semibold text-[#172318]">{b.batchCode}</div>
                      <div className="text-xs font-mono-num text-[#5A6B5C]">{b.purchaseDate}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#172318]">{b.fruitType}</div>
                      <div className="text-xs text-[#5A6B5C]">{b.supplierName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {b.phone ? (
                        <div className="flex items-center gap-1.5 font-mono-num font-medium text-[#172318]">
                          <Phone className="w-3 h-3 text-[#315C32] shrink-0" />
                          <span>{b.phone}</span>
                        </div>
                      ) : (
                        <div className="text-[#5A6B5C]">—</div>
                      )}
                      {b.location && (
                        <div className="flex items-start gap-1.5 text-[#5A6B5C] mt-0.5 max-w-[210px]">
                          <MapPin className="w-3 h-3 text-[#315C32] shrink-0 mt-0.5" />
                          <span className="truncate" title={b.location}>{b.location}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#172318] whitespace-nowrap">
                      {formatNumber(b.weightKg)} kg
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#5A6B5C] whitespace-nowrap">
                      {formatVnd(b.unitPriceVnd, lang)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#315C32] whitespace-nowrap">
                      {formatVnd(b.totalAmountVnd, lang)}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold text-[#172318]">
                        {lang === 'vi' ? `Loại ${b.qualityGrade}` : `Grade ${b.qualityGrade}`}
                        {' · '}
                        <button
                          type="button"
                          onClick={() => handleTogglePayment(b)}
                          className={`underline-offset-2 hover:underline cursor-pointer ${
                            b.paymentStatus === 'paid' ? 'text-[#315C32]' : 'text-amber-700'
                          }`}
                          title={lang === 'vi' ? 'Nhấn để đổi trạng thái thanh toán' : 'Click to toggle payment status'}
                        >
                          {b.paymentStatus === 'paid'
                            ? lang === 'vi'
                              ? 'Đã thanh toán'
                              : 'Paid'
                            : lang === 'vi'
                            ? 'Chờ thanh toán'
                            : 'Pending'}
                        </button>
                      </div>
                      {b.qualityNotes && <div className="text-[#5A6B5C] truncate max-w-[200px]">{b.qualityNotes}</div>}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openModal(b)}
                          className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-[#315C32] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(b.id)}
                          className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-red-700 cursor-pointer"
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

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <h3 className="font-display text-lg font-bold text-[#172318]">
                {editing
                  ? lang === 'vi'
                    ? 'Chỉnh sửa lô thu mua'
                    : 'Edit Procurement Batch'
                  : lang === 'vi'
                  ? 'Ghi nhận lô thu mua mới'
                  : 'New Procurement Batch'}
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
                    {lang === 'vi' ? 'Mã lô thu mua' : 'Batch Code'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.batchCode}
                    value={batchCode}
                    onChange={(e) => setBatchCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Ngày thu mua' : 'Purchase Date'} *
                  </label>
                  <input
                    type="date"
                    required
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              {suppliers.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Chọn từ danh bạ Nguồn cung ứng' : 'Select Registered Supplier'}
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => handleSelectSupplier(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                  >
                    <option value="">{lang === 'vi' ? '-- Nhập thủ công hoặc chọn NCC --' : '-- Manual or pick supplier --'}</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.province})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Tên nhà cung cấp' : 'Supplier Name'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.name}
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Loại trái cây tươi' : 'Fruit Type'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={fruitType}
                    onChange={(e) => setFruitType(e.target.value)}
                    placeholder="Xoài Cát Hòa Lộc"
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Số điện thoại liên hệ' : 'Phone Number'}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.phone}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={lang === 'vi' ? 'VD: 0913 789 456' : 'e.g. 0913 789 456'}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Địa điểm thu mua (Location)' : 'Location / Collection Area'}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.address}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={lang === 'vi' ? 'VD: Xã Mỹ Xương, Cao Lãnh, Đồng Tháp' : 'e.g. Cao Lanh, Dong Thap'}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Khối lượng (kg)' : 'Weight (kg)'} *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.1"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Đơn giá (VNĐ/kg)' : 'Unit Price (VND/kg)'} *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={unitPriceVnd}
                    onChange={(e) => setUnitPriceVnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Thành tiền dự kiến' : 'Total Amount'}
                  </label>
                  <div className="px-3 py-2 text-sm bg-[#FAFBF9] border border-[#E2E6DF] rounded-lg font-mono-num font-semibold text-[#315C32]">
                    {formatVnd((Number(weightKg) || 0) * (Number(unitPriceVnd) || 0), lang)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Phân loại chất lượng' : 'Quality Grade'}
                  </label>
                  <select
                    value={qualityGrade}
                    onChange={(e) => setQualityGrade(e.target.value as QualityGrade)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                  >
                    <option value="A">{lang === 'vi' ? 'Loại A — Tuyển chọn' : 'Grade A — Premium'}</option>
                    <option value="B">{lang === 'vi' ? 'Loại B — Tiêu chuẩn' : 'Grade B — Standard'}</option>
                    <option value="C">{lang === 'vi' ? 'Loại C — Sơ chế' : 'Grade C — Processing'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Trạng thái thanh toán' : 'Payment Status'}
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                  >
                    <option value="pending">{lang === 'vi' ? 'Chờ thanh toán' : 'Pending'}</option>
                    <option value="paid">{lang === 'vi' ? 'Đã thanh toán' : 'Paid'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Ghi chú chất lượng (độ chín, độ Brix, độ ẩm)' : 'Quality Notes (Ripeness, Brix, Moisture)'}
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.notes}
                  value={qualityNotes}
                  onChange={(e) => setQualityNotes(e.target.value)}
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
