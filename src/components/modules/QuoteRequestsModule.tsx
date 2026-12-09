import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, MessageSquareQuote, Trash2, CheckCircle2, ArrowRight } from 'lucide-react';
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
import { formatNumber } from '../../i18n';
import { FIELD_LIMITS, type QuoteRequest, type QuoteRequestStatus } from '../../types';

const REQUEST_STATUS_MAP: Record<QuoteRequestStatus, { vi: string; en: string; cls: string }> = {
  new: { vi: 'Mới tiếp nhận', en: 'Newly Received', cls: 'text-amber-700' },
  consulting: { vi: 'Đang tư vấn', en: 'In Consultation', cls: 'text-blue-700' },
  responded: { vi: 'Đã phản hồi', en: 'Responded', cls: 'text-[#315C32]' },
};

interface QuoteRequestsModuleProps {
  onConvertToSalesQuote?: (req: QuoteRequest) => void;
}

export const QuoteRequestsModule: React.FC<QuoteRequestsModuleProps> = ({ onConvertToSalesQuote }) => {
  const { lang, t, firebaseUser, hasPermission } = useApp();
  const [requests, setRequests] = useState<QuoteRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create Request Modal (for logging inquiries received via phone/Zalo/email)
  const [createOpen, setCreateOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [zalo, setZalo] = useState('');
  const [email, setEmail] = useState('');
  const [requestedProducts, setRequestedProducts] = useState('');
  const [estimatedQuantityKg, setEstimatedQuantityKg] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  // Selected Detail / Update Drawer
  const [activeReq, setActiveReq] = useState<QuoteRequest | null>(null);
  const [editStatus, setEditStatus] = useState<QuoteRequestStatus>('new');
  const [editStaffNote, setEditStaffNote] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'quote_requests'), orderBy('receivedDate', 'desc'), limit(200))
      );
      setRequests(snap.docs.map((d) => ({ ...(d.data() as Omit<QuoteRequest, 'id'>), id: d.id })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'quote_requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.customerName} ${r.companyName} ${r.phone} ${r.requestedProducts} ${r.message}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, searchTerm, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await addDoc(collection(db, 'quote_requests'), {
        customerName: customerName.trim().slice(0, FIELD_LIMITS.name),
        companyName: companyName.trim().slice(0, FIELD_LIMITS.name),
        phone: phone.trim().slice(0, 40),
        zalo: zalo.trim().slice(0, 60),
        email: email.trim().slice(0, FIELD_LIMITS.email),
        requestedProducts: requestedProducts.trim().slice(0, 500),
        estimatedQuantityKg: Math.max(0, Number(estimatedQuantityKg) || 0),
        message: message.trim().slice(0, FIELD_LIMITS.message),
        status: 'new',
        staffNote: '',
        receivedDate: new Date().toISOString().slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy: firebaseUser.uid,
      });
      setCreateOpen(false);
      setCustomerName('');
      setCompanyName('');
      setPhone('');
      setZalo('');
      setEmail('');
      setRequestedProducts('');
      setEstimatedQuantityKg('');
      setMessage('');
      await loadRequests();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'quote_requests');
    } finally {
      setSaving(false);
    }
  };

  const openUpdate = (req: QuoteRequest) => {
    setActiveReq(req);
    setEditStatus(req.status);
    setEditStaffNote(req.staffNote || '');
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !activeReq) return;
    setUpdating(true);
    try {
      await updateDoc(doc(db, 'quote_requests', activeReq.id), {
        status: editStatus,
        staffNote: editStaffNote.trim().slice(0, FIELD_LIMITS.notes),
        updatedAt: serverTimestamp(),
        updatedBy: firebaseUser.uid,
      });
      setActiveReq(null);
      await loadRequests();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quote_requests/${activeReq.id}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleQuickStatus = async (req: QuoteRequest, nextStatus: QuoteRequestStatus) => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'quote_requests', req.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
        updatedBy: firebaseUser.uid,
      });
      await loadRequests();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quote_requests/${req.id}`);
    }
  };

  const handleSeedSamples = async () => {
    if (!firebaseUser || requests.length > 0) return;
    setSeeding(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const samples = [
        {
          customerName: 'Chị Nguyễn Thảo Vy',
          companyName: 'Cửa hàng Nông Sản Sạch An Khang',
          phone: '0908 776 321',
          zalo: '0908 776 321',
          email: 'ankhang.organic@gmail.com',
          requestedProducts: 'Xoài sấy dẻo 250g, Thanh long đỏ sấy dẻo 200g',
          estimatedQuantityKg: 150,
          message: 'Cần báo giá sỉ đóng túi zip có tem nhãn riêng để phân phối chuỗi cửa hàng tại TP.HCM.',
          status: 'new' as QuoteRequestStatus,
          staffNote: '',
          receivedDate: today,
        },
        {
          customerName: 'Mr. David Chen',
          companyName: 'Pacific Fruit Distributors Pte Ltd',
          phone: '+65 9123 4567',
          zalo: '',
          email: 'david.chen@pacificfruit.sg',
          requestedProducts: 'Soft-Dried Mango, Soft-Dried Pineapple (10kg bulk)',
          estimatedQuantityKg: 2000,
          message: 'Looking for FOB Ho Chi Minh quotation and shelf-life certificate for Singapore retail chain.',
          status: 'consulting' as QuoteRequestStatus,
          staffNote: 'Đã gửi catalogue và mẫu thử qua DHL.',
          receivedDate: today,
        },
        {
          customerName: 'Anh Phạm Quốc Bảo',
          companyName: 'Công ty Quà Tặng Doanh Nghiệp Phúc Lộc',
          phone: '0938 112 890',
          zalo: '0938 112 890',
          email: 'baopham@phuclocgifts.vn',
          requestedProducts: 'Combo Trái cây sấy dẻo quà Tết (Xoài, Dứa, Thanh long)',
          estimatedQuantityKg: 500,
          message: 'Đặt gia công hộp quà doanh nghiệp giao đầu tháng sau.',
          status: 'responded' as QuoteRequestStatus,
          staffNote: 'Đã gửi bảng giá sỉ cấp 1 qua Zalo.',
          receivedDate: today,
        },
      ];
      await Promise.all(
        samples.map((s) =>
          addDoc(collection(db, 'quote_requests'), {
            ...s,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            updatedBy: firebaseUser.uid,
          })
        )
      );
      await loadRequests();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'quote_requests');
    } finally {
      setSeeding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteDoc(doc(db, 'quote_requests', id));
      if (activeReq?.id === id) setActiveReq(null);
      await loadRequests();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `quote_requests/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#172318]">
            {lang === 'vi' ? 'Yêu cầu báo giá từ khách hàng' : 'Customer Quote Requests'}
          </h2>
          <p className="text-sm text-[#5A6B5C] mt-0.5">
            {lang === 'vi'
              ? 'Tiếp nhận, theo dõi tiến độ tư vấn và cập nhật trạng thái phản hồi khách hàng.'
              : 'Track incoming customer quotation inquiries and consultation status.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'vi' ? 'Ghi nhận yêu cầu mới' : 'Log Customer Inquiry'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E6DF] rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5A6B5C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.search}
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#F1F3EE] rounded-lg border border-[#E2E6DF] overflow-x-auto">
          {(['all', 'new', 'consulting', 'responded'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st ? 'bg-white text-[#315C32] shadow-xs' : 'text-[#5A6B5C]'
              }`}
            >
              {st === 'all' ? t.filterAll : REQUEST_STATUS_MAP[st][lang]}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#5A6B5C]">{t.loading}</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <MessageSquareQuote className="w-8 h-8 text-[#5A6B5C] mx-auto" />
            <div className="font-display font-bold text-base text-[#172318]">{t.emptyTitle}</div>
            <p className="text-sm text-[#5A6B5C] max-w-md mx-auto">{t.emptyDesc}</p>
            {requests.length === 0 && (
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
          <div className="divide-y divide-[#E2E6DF]">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAFBF9]/80"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-bold ${REQUEST_STATUS_MAP[r.status].cls}`}>
                      {REQUEST_STATUS_MAP[r.status][lang]}
                    </span>
                    <span className="text-[#5A6B5C]">·</span>
                    <span className="font-mono-num text-[#5A6B5C]">{r.receivedDate}</span>
                    {r.estimatedQuantityKg > 0 && (
                      <>
                        <span className="text-[#5A6B5C]">·</span>
                        <span className="font-mono-num font-semibold text-[#172318]">
                          ~{formatNumber(r.estimatedQuantityKg)} kg
                        </span>
                      </>
                    )}
                  </div>

                  <div className="font-display font-bold text-base text-[#172318]">
                    {r.customerName}
                    {r.companyName ? <span className="font-normal text-[#5A6B5C]"> — {r.companyName}</span> : ''}
                  </div>

                  <div className="text-xs text-[#5A6B5C] font-mono-num">
                    {[r.phone, r.zalo ? `Zalo: ${r.zalo}` : '', r.email].filter(Boolean).join(' · ')}
                  </div>

                  <div className="text-sm text-[#172318]">
                    <span className="font-semibold">{lang === 'vi' ? 'Sản phẩm quan tâm: ' : 'Products: '}</span>
                    {r.requestedProducts}
                  </div>

                  {r.message && <p className="text-xs text-[#5A6B5C] leading-relaxed">{r.message}</p>}
                  {r.staffNote && (
                    <div className="text-xs text-[#315C32] bg-[#EEF6E2]/60 px-3 py-1.5 rounded-lg inline-block">
                      {lang === 'vi' ? 'Ghi chú nội bộ: ' : 'Staff note: '}
                      {r.staffNote}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={r.status}
                    onChange={(e) => handleQuickStatus(r, e.target.value as QuoteRequestStatus)}
                    className={`px-2.5 py-2 rounded-lg border border-[#E2E6DF] bg-white text-xs font-semibold focus:outline-none focus:border-[#315C32] cursor-pointer ${REQUEST_STATUS_MAP[r.status].cls}`}
                  >
                    {(Object.keys(REQUEST_STATUS_MAP) as QuoteRequestStatus[]).map((st) => (
                      <option key={st} value={st} className="text-[#172318]">
                        {REQUEST_STATUS_MAP[st][lang]}
                      </option>
                    ))}
                  </select>
                  {onConvertToSalesQuote && hasPermission('sales') && (
                    <button
                      type="button"
                      onClick={() => onConvertToSalesQuote(r)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] cursor-pointer whitespace-nowrap"
                    >
                      <span>{lang === 'vi' ? 'Lập báo giá Sales' : 'Create Sales Quote'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openUpdate(r)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E6DF] text-[#172318] text-xs font-semibold hover:border-[#315C32] cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#315C32]" />
                    <span>{lang === 'vi' ? 'Ghi chú' : 'Notes'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r.id)}
                    className="p-2 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Update Status Modal */}
      {activeReq && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <h3 className="font-display text-lg font-bold text-[#172318]">
                {lang === 'vi' ? 'Cập nhật trạng thái tư vấn' : 'Update Consultation Status'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveReq(null)}
                className="text-xs font-semibold text-[#5A6B5C] cursor-pointer"
              >
                {t.close}
              </button>
            </div>

            <form onSubmit={handleUpdateStatus} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF] text-xs space-y-1">
                <div className="font-bold text-sm text-[#172318]">{activeReq.customerName}</div>
                <div className="text-[#5A6B5C]">{activeReq.requestedProducts}</div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Trạng thái xử lý' : 'Processing Status'}
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as QuoteRequestStatus)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                >
                  {(Object.keys(REQUEST_STATUS_MAP) as QuoteRequestStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {REQUEST_STATUS_MAP[st][lang]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Ghi chú tư vấn của nhân viên' : 'Staff Consultation Note'}
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.notes}
                  value={editStaffNote}
                  onChange={(e) => setEditStaffNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveReq(null)}
                  className="px-4 py-2 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-60 cursor-pointer"
                >
                  {updating ? t.loading : t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Request Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <h3 className="font-display text-lg font-bold text-[#172318]">
                {lang === 'vi' ? 'Ghi nhận yêu cầu báo giá mới' : 'Log Customer Quote Request'}
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-xs font-semibold text-[#5A6B5C] cursor-pointer"
              >
                {t.close}
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Tên khách hàng' : 'Customer Name'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.name}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Công ty / Cửa hàng' : 'Company'}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.name}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg"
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
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">Zalo</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={zalo}
                    onChange={(e) => setZalo(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">Email</label>
                  <input
                    type="email"
                    maxLength={FIELD_LIMITS.email}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Sản phẩm khách yêu cầu' : 'Requested Products'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={500}
                    value={requestedProducts}
                    onChange={(e) => setRequestedProducts(e.target.value)}
                    placeholder="Xoài sấy dẻo, Thanh long đỏ sấy dẻo"
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Sản lượng dự kiến (kg)' : 'Est. Qty (kg)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={estimatedQuantityKg}
                    onChange={(e) => setEstimatedQuantityKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Nội dung yêu cầu chi tiết' : 'Inquiry Message'}
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.message}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E6DF]">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? t.loading : t.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
