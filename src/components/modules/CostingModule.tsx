import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calculator,
  Save,
  Trash2,
  Plus,
  FileSpreadsheet,
  Factory,
  Truck,
  Send,
  ArrowUpRight,
} from 'lucide-react';
import {
  collection,
  addDoc,
  setDoc,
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
  type CostingSheet,
  type CostingSourceMode,
  type DriedProduct,
  type ProcurementBatch,
  type ProductInternalPrice,
} from '../../types';
import {
  ExternalSupplierCostingPanel,
  type ExternalSupplierSavePayload,
} from './ExternalSupplierCostingPanel';
import {
  InHouseCostingPanel,
  type InHouseSavePayload,
} from './InHouseCostingPanel';
import type { SalesQuoteDraftInput } from './SalesModule';

export interface CostingDraftInput {
  productId?: string;
  title?: string;
}

interface CostingModuleProps {
  initialProductDraft?: CostingDraftInput | null;
  onConsumeProductDraft?: () => void;
  onSendToSales?: (draft: SalesQuoteDraftInput) => void;
}

export const CostingModule: React.FC<CostingModuleProps> = ({
  initialProductDraft,
  onConsumeProductDraft,
  onSendToSales,
}) => {
  const { lang, t, firebaseUser, hasPermission } = useApp();
  const [sheets, setSheets] = useState<CostingSheet[]>([]);
  const [products, setProducts] = useState<DriedProduct[]>([]);
  const [batches, setBatches] = useState<ProcurementBatch[]>([]);
  const [internalPrices, setInternalPrices] = useState<Record<string, ProductInternalPrice>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [syncingPrice, setSyncingPrice] = useState(false);
  const [priceSyncNotice, setPriceSyncNotice] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [productId, setProductId] = useState('');
  const [costingSourceMode, setCostingSourceMode] = useState<CostingSourceMode>('in_house');
  const [inHouseSubMode, setInHouseSubMode] = useState<'bang3' | 'fresh_ratio'>('bang3');
  const [externalSupplierName, setExternalSupplierName] = useState('');
  const [externalPurchasePriceVnd, setExternalPurchasePriceVnd] = useState(145000);
  const [externalInboundFeeVnd, setExternalInboundFeeVnd] = useState(4000);

  const [freshToDriedRatio, setFreshToDriedRatio] = useState(8.5);
  const [freshFruitPriceVnd, setFreshFruitPriceVnd] = useState(16000);
  const [additivesCostVnd, setAdditivesCostVnd] = useState(8500);
  const [packagingCostVnd, setPackagingCostVnd] = useState(12000);
  const [laborCostVnd, setLaborCostVnd] = useState(14000);
  const [electricityOpsCostVnd, setElectricityOpsCostVnd] = useState(11000);
  const [otherOverheadVnd, setOtherOverheadVnd] = useState(5000);
  const [wastePercent, setWastePercent] = useState(5);
  const [vatPercent, setVatPercent] = useState(8);
  const [citPercent, setCitPercent] = useState(20);
  const [targetMarginPercent, setTargetMarginPercent] = useState(22);
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sheetSnap, prodSnap, batchSnap, priceSnap] = await Promise.all([
        getDocs(query(collection(db, 'costing_sheets'), orderBy('updatedAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'products'), limit(100))),
        getDocs(query(collection(db, 'procurement_batches'), orderBy('purchaseDate', 'desc'), limit(40))),
        getDocs(query(collection(db, 'product_internal_prices'), limit(100))),
      ]);
      setSheets(sheetSnap.docs.map((d) => ({ ...(d.data() as Omit<CostingSheet, 'id'>), id: d.id })));
      setProducts(prodSnap.docs.map((d) => ({ ...(d.data() as Omit<DriedProduct, 'id'>), id: d.id })));
      setBatches(batchSnap.docs.map((d) => ({ ...(d.data() as Omit<ProcurementBatch, 'id'>), id: d.id })));
      const priceMap: Record<string, ProductInternalPrice> = {};
      priceSnap.docs.forEach((d) => {
        priceMap[d.id] = d.data() as ProductInternalPrice;
      });
      setInternalPrices(priceMap);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'costing_sheets');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!initialProductDraft) return;
    setCostingSourceMode('in_house');
    setInHouseSubMode('fresh_ratio');
    setEditingId(null);
    if (initialProductDraft.productId) {
      setProductId(initialProductDraft.productId);
    }
    if (initialProductDraft.title) {
      setTitle(initialProductDraft.title);
    }
    setPriceSyncNotice(null);
    onConsumeProductDraft?.();
  }, [initialProductDraft, onConsumeProductDraft]);

  const calc = useMemo(() => {
    const safeWastePct = Math.max(0, wastePercent);
    const packaging = Math.max(0, packagingCostVnd);
    const overhead = Math.max(0, otherOverheadVnd);

    let baseSourceCost = 0;
    let secondaryCost = 0;

    if (costingSourceMode === 'external_supplier') {
      baseSourceCost = Math.max(0, externalPurchasePriceVnd) * (1 + safeWastePct / 100);
      secondaryCost = Math.max(0, externalInboundFeeVnd) + packaging + overhead;
    } else {
      const rawFruitBase = Math.max(0, freshToDriedRatio) * Math.max(0, freshFruitPriceVnd);
      baseSourceCost = rawFruitBase * (1 + safeWastePct / 100);
      secondaryCost =
        Math.max(0, additivesCostVnd) +
        packaging +
        Math.max(0, laborCostVnd) +
        Math.max(0, electricityOpsCostVnd) +
        overhead;
    }

    const totalProductionCostVnd = baseSourceCost + secondaryCost;

    const safeCit = Math.min(50, Math.max(0, citPercent));
    const safeTarget = Math.min(85, Math.max(0, targetMarginPercent));
    const preTaxMarginRatio = Math.min(0.92, (safeTarget / 100) / Math.max(0.1, 1 - safeCit / 100));

    const suggestedPreTaxPriceVnd =
      totalProductionCostVnd / Math.max(0.08, 1 - preTaxMarginRatio);
    const grossProfit = Math.max(0, suggestedPreTaxPriceVnd - totalProductionCostVnd);
    const citAmountVnd = grossProfit * (safeCit / 100);
    const netProfitVnd = grossProfit - citAmountVnd;
    const vatAmountVnd = suggestedPreTaxPriceVnd * (Math.max(0, vatPercent) / 100);
    const suggestedVatPriceVnd = suggestedPreTaxPriceVnd + vatAmountVnd;

    return {
      baseSourceCost,
      secondaryCost,
      packaging,
      overhead,
      totalProductionCostVnd,
      citAmountVnd,
      netProfitVnd,
      vatAmountVnd,
      suggestedPreTaxPriceVnd,
      suggestedVatPriceVnd,
    };
  }, [
    costingSourceMode,
    externalPurchasePriceVnd,
    externalInboundFeeVnd,
    freshToDriedRatio,
    freshFruitPriceVnd,
    wastePercent,
    additivesCostVnd,
    packagingCostVnd,
    laborCostVnd,
    electricityOpsCostVnd,
    otherOverheadVnd,
    citPercent,
    targetMarginPercent,
    vatPercent,
  ]);

  const resetNew = () => {
    setEditingId(null);
    setTitle('');
    setProductId('');
    setCostingSourceMode('in_house');
    setExternalSupplierName('');
    setExternalPurchasePriceVnd(145000);
    setExternalInboundFeeVnd(4000);
    setFreshToDriedRatio(8.5);
    setFreshFruitPriceVnd(16000);
    setAdditivesCostVnd(8500);
    setPackagingCostVnd(12000);
    setLaborCostVnd(14000);
    setElectricityOpsCostVnd(11000);
    setOtherOverheadVnd(5000);
    setWastePercent(5);
    setVatPercent(8);
    setCitPercent(20);
    setTargetMarginPercent(22);
    setNotes('');
  };

  const loadSheetIntoCalculator = (s: CostingSheet) => {
    setEditingId(s.id);
    setTitle(s.title);
    setProductId(s.productId);
    setCostingSourceMode(s.costingSourceMode || 'in_house');
    setExternalSupplierName(s.externalSupplierName || '');
    setExternalPurchasePriceVnd(s.externalPurchasePriceVnd || 0);
    setExternalInboundFeeVnd(s.externalInboundFeeVnd || 0);
    setFreshToDriedRatio(s.freshToDriedRatio);
    setFreshFruitPriceVnd(s.freshFruitPriceVnd);
    setAdditivesCostVnd(s.additivesCostVnd);
    setPackagingCostVnd(s.packagingCostVnd);
    setLaborCostVnd(s.laborCostVnd);
    setElectricityOpsCostVnd(s.electricityOpsCostVnd);
    setOtherOverheadVnd(s.otherOverheadVnd);
    setWastePercent(s.wastePercent);
    setVatPercent(s.vatPercent);
    setCitPercent(s.citPercent);
    setTargetMarginPercent(s.targetMarginPercent);
    setNotes(s.notes);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const finalTitle =
      title.trim() ||
      (lang === 'vi'
        ? `Bảng tính giá thành (${new Date().toLocaleDateString('vi-VN')})`
        : `Costing Sheet (${new Date().toISOString().slice(0, 10)})`);

    setSaving(true);
    setSavedNotice(false);
    try {
      const payload = {
        title: finalTitle.slice(0, FIELD_LIMITS.name),
        productId: productId.slice(0, 128),
        costingSourceMode,
        externalSupplierName: externalSupplierName.trim().slice(0, FIELD_LIMITS.name),
        externalPurchasePriceVnd: Math.max(0, Number(externalPurchasePriceVnd) || 0),
        externalInboundFeeVnd: Math.max(0, Number(externalInboundFeeVnd) || 0),
        freshToDriedRatio: Math.max(0, Number(freshToDriedRatio) || 0),
        freshFruitPriceVnd: Math.max(0, Number(freshFruitPriceVnd) || 0),
        additivesCostVnd: Math.max(0, Number(additivesCostVnd) || 0),
        packagingCostVnd: Math.max(0, Number(packagingCostVnd) || 0),
        laborCostVnd: Math.max(0, Number(laborCostVnd) || 0),
        electricityOpsCostVnd: Math.max(0, Number(electricityOpsCostVnd) || 0),
        otherOverheadVnd: Math.max(0, Number(otherOverheadVnd) || 0),
        wastePercent: Math.min(99, Math.max(0, Number(wastePercent) || 0)),
        vatPercent: Math.min(50, Math.max(0, Number(vatPercent) || 0)),
        citPercent: Math.min(50, Math.max(0, Number(citPercent) || 0)),
        targetMarginPercent: Math.min(99, Math.max(0, Number(targetMarginPercent) || 0)),
        totalProductionCostVnd: Math.round(calc.totalProductionCostVnd),
        suggestedPreTaxPriceVnd: Math.round(calc.suggestedPreTaxPriceVnd),
        suggestedVatPriceVnd: Math.round(calc.suggestedVatPriceVnd),
        notes: notes.trim().slice(0, FIELD_LIMITS.notes),
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, 'costing_sheets', editingId), payload);
      } else {
        const ref = await addDoc(collection(db, 'costing_sheets'), {
          ...payload,
          createdAt: serverTimestamp(),
          createdBy: firebaseUser.uid,
        });
        setEditingId(ref.id);
      }
      setSavedNotice(true);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'costing_sheets');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExternalRow = async (ext: ExternalSupplierSavePayload) => {
    if (!firebaseUser) return;
    try {
      await addDoc(collection(db, 'costing_sheets'), {
        title: ext.title.slice(0, FIELD_LIMITS.name),
        productId: '',
        costingSourceMode: 'external_supplier',
        externalSupplierName: ext.externalSupplierName.slice(0, FIELD_LIMITS.name),
        externalPurchasePriceVnd: Math.max(0, ext.externalPurchasePriceVnd),
        externalInboundFeeVnd: Math.max(0, ext.externalInboundFeeVnd),
        freshToDriedRatio: 0,
        freshFruitPriceVnd: 0,
        additivesCostVnd: 0,
        packagingCostVnd: 0,
        laborCostVnd: 0,
        electricityOpsCostVnd: 0,
        otherOverheadVnd: 0,
        wastePercent: Math.min(99, Math.max(0, ext.wastePercent)),
        vatPercent: Math.min(50, Math.max(0, ext.vatPercent)),
        citPercent: 0,
        targetMarginPercent: Math.min(99, Math.max(0, ext.targetMarginPercent)),
        totalProductionCostVnd: Math.max(0, ext.totalProductionCostVnd),
        suggestedPreTaxPriceVnd: Math.max(0, ext.suggestedPreTaxPriceVnd),
        suggestedVatPriceVnd: Math.max(0, ext.suggestedVatPriceVnd),
        notes: ext.notes.slice(0, FIELD_LIMITS.notes),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: firebaseUser.uid,
      });
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'costing_sheets');
    }
  };

  const handleSaveBang3Row = async (item: InHouseSavePayload) => {
    if (!firebaseUser) return;
    try {
      await addDoc(collection(db, 'costing_sheets'), {
        title: item.title.slice(0, FIELD_LIMITS.name),
        productId: '',
        costingSourceMode: 'in_house',
        externalSupplierName: '',
        externalPurchasePriceVnd: 0,
        externalInboundFeeVnd: 0,
        freshToDriedRatio: 0,
        freshFruitPriceVnd: Math.max(0, item.freshFruitPriceVnd),
        additivesCostVnd: Math.max(0, item.additivesCostVnd),
        packagingCostVnd: Math.max(0, item.packagingCostVnd),
        laborCostVnd: 0,
        electricityOpsCostVnd: 0,
        otherOverheadVnd: 0,
        wastePercent: Math.min(99, Math.max(0, item.wastePercent)),
        vatPercent: Math.min(50, Math.max(0, item.vatPercent)),
        citPercent: 0,
        targetMarginPercent: Math.min(99, Math.max(0, item.targetMarginPercent)),
        totalProductionCostVnd: Math.max(0, item.totalProductionCostVnd),
        suggestedPreTaxPriceVnd: Math.max(0, item.suggestedPreTaxPriceVnd),
        suggestedVatPriceVnd: Math.max(0, item.suggestedVatPriceVnd),
        notes: item.notes.slice(0, FIELD_LIMITS.notes),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: firebaseUser.uid,
      });
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'costing_sheets');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteDoc(doc(db, 'costing_sheets', id));
      if (editingId === id) resetNew();
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `costing_sheets/${id}`);
    }
  };

  const handleSyncToInternalPricing = async () => {
    if (!firebaseUser || !productId || !hasPermission('products_pricing')) return;
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    setSyncingPrice(true);
    setPriceSyncNotice(null);
    try {
      const existing = internalPrices[productId];
      const costVnd = Math.max(0, Math.round(calc.totalProductionCostVnd));
      const tier1Vnd = Math.max(0, Math.round(calc.suggestedPreTaxPriceVnd));
      const tier2Vnd =
        existing?.wholesaleTier2Vnd && existing.wholesaleTier2Vnd > 0
          ? existing.wholesaleTier2Vnd
          : Math.round(tier1Vnd * 1.08);
      const exportUsd =
        existing?.exportFobUsd && existing.exportFobUsd > 0
          ? existing.exportFobUsd
          : Number((tier1Vnd / 25400).toFixed(2));
      const retailVnd =
        existing?.retailSuggestedVnd && existing.retailSuggestedVnd > 0
          ? existing.retailSuggestedVnd
          : Math.round(calc.suggestedVatPriceVnd * 1.25);

      await setDoc(doc(db, 'product_internal_prices', productId), {
        productId,
        productName: prod.name.slice(0, FIELD_LIMITS.name),
        costPriceVnd: costVnd,
        wholesaleTier1Vnd: tier1Vnd,
        wholesaleTier2Vnd: tier2Vnd,
        exportFobUsd: exportUsd,
        retailSuggestedVnd: retailVnd,
        moqKg: existing?.moqKg ?? 50,
        effectiveDate: new Date().toISOString().slice(0, 10),
        pricingNotes: (
          existing?.pricingNotes ||
          `${lang === 'vi' ? 'Đồng bộ từ Tính giá thành' : 'Synced from Costing'}: ${title || prod.name}`
        ).slice(0, 500),
        updatedAt: serverTimestamp(),
        updatedBy: firebaseUser.uid,
      });

      await loadData();
      setPriceSyncNotice(
        lang === 'vi'
          ? `Đã cập nhật giá vốn (${formatVnd(costVnd, lang)}) & Sỉ C1 (${formatVnd(tier1Vnd, lang)}) cho "${prod.name}".`
          : `Synced cost & Tier 1 price for "${prod.name}".`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `product_internal_prices/${productId}`);
    } finally {
      setSyncingPrice(false);
    }
  };

  const handleSendQuickToSales = () => {
    if (!onSendToSales) return;
    const linkedProd = productId ? products.find((p) => p.id === productId) : undefined;
    const itemName = linkedProd?.name || title.trim() || (lang === 'vi' ? 'Sản phẩm sấy dẻo' : 'Dried Fruit');
    onSendToSales({
      customerName: '',
      contactInfo: '',
      customerType: 'domestic_wholesale',
      currency: 'VND',
      notes: `${lang === 'vi' ? 'Từ Tính giá thành' : 'From Costing'}: ${itemName} (Giá vốn: ${formatVnd(Math.round(calc.totalProductionCostVnd), lang)} · VAT ${vatPercent}%)`,
      items: [
        {
          productId: linkedProd?.id || '',
          productName: itemName,
          packagingSpec: linkedProd?.packagingSpec || '',
          quantityKg: 100,
          unitSellPrice: Math.round(calc.suggestedPreTaxPriceVnd),
          unitCostPrice: Math.round(calc.totalProductionCostVnd),
        },
      ],
    });
  };

  const savedExternalSheets = useMemo(
    () => sheets.filter((s) => s.costingSourceMode === 'external_supplier'),
    [sheets],
  );

  const savedInHouseSheets = useMemo(
    () => sheets.filter((s) => (s.costingSourceMode || 'in_house') === 'in_house'),
    [sheets],
  );

  const barTotal = Math.max(1, calc.suggestedPreTaxPriceVnd);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#172318]">
            {lang === 'vi' ? 'Tính giá thành & Đề xuất định giá' : 'Production Costing & Price Calculator'}
          </h2>
          <p className="text-sm text-[#5A6B5C] mt-0.5">
            {lang === 'vi'
              ? 'So sánh và tính giá vốn cho hàng tự chế biến tại xưởng hoặc nhập thành phẩm từ nhà cung cấp khác.'
              : 'Calculate landed cost & selling price for in-house manufacturing or external supplier sourcing.'}
          </p>
        </div>
        {costingSourceMode === 'in_house' && inHouseSubMode === 'fresh_ratio' && (
          <button
            type="button"
            onClick={resetNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E2E6DF] bg-white text-xs font-semibold text-[#172318] hover:border-[#315C32] cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'vi' ? 'Bảng tính mới' : 'New Calculation'}</span>
          </button>
        )}
      </div>

      {/* Top Source Mode Segmented Switcher */}
      <div className="bg-white border border-[#E2E6DF] rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-semibold text-[#172318] px-1">
          {lang === 'vi' ? 'Nguồn hình thành sản phẩm:' : 'Costing Source Mode:'}
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 bg-[#F1F3EE] rounded-xl border border-[#E2E6DF] sm:min-w-[440px]">
          <button
            type="button"
            onClick={() => setCostingSourceMode('in_house')}
            className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              costingSourceMode === 'in_house'
                ? 'bg-[#315C32] text-white shadow-xs'
                : 'text-[#5A6B5C] hover:text-[#172318]'
            }`}
          >
            <Factory className="w-4 h-4 shrink-0" />
            <span>{lang === 'vi' ? 'Tự chế biến tại xưởng' : 'In-House Processing'}</span>
          </button>
          <button
            type="button"
            onClick={() => setCostingSourceMode('external_supplier')}
            className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              costingSourceMode === 'external_supplier'
                ? 'bg-[#315C32] text-white shadow-xs'
                : 'text-[#5A6B5C] hover:text-[#172318]'
            }`}
          >
            <Truck className="w-4 h-4 shrink-0" />
            <span>{lang === 'vi' ? 'Nhập từ nhà cung cấp khác' : 'From External Supplier'}</span>
          </button>
        </div>
      </div>

      {costingSourceMode === 'external_supplier' ? (
        <ExternalSupplierCostingPanel
          onSaveRowToFirestore={handleSaveExternalRow}
          savedExternalSheets={savedExternalSheets}
          onDeleteSavedSheet={handleDelete}
          onSendToSales={hasPermission('sales') ? onSendToSales : undefined}
        />
      ) : (
        <div className="space-y-5">
          {/* Sub-mode switcher inside Tự chế biến tại xưởng */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInHouseSubMode('bang3')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                inHouseSubMode === 'bang3'
                  ? 'bg-[#EEF6E2] text-[#315C32] border border-[#315C32]'
                  : 'bg-white border border-[#E2E6DF] text-[#5A6B5C] hover:text-[#172318]'
              }`}
            >
              {lang === 'vi'
                ? 'Bảng 3 · Tính giá đóng gói & chế biến (Atex France)'
                : 'Sheet 3 · Retail Packaging & Processing (Atex France)'}
            </button>
            <button
              type="button"
              onClick={() => setInHouseSubMode('fresh_ratio')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                inHouseSubMode === 'fresh_ratio'
                  ? 'bg-[#EEF6E2] text-[#315C32] border border-[#315C32]'
                  : 'bg-white border border-[#E2E6DF] text-[#5A6B5C] hover:text-[#172318]'
              }`}
            >
              {lang === 'vi'
                ? 'Tính nhanh từ trái cây tươi (Tỷ lệ tươi / khô)'
                : 'Quick Fresh-to-Dried Ratio Calculator'}
            </button>
          </div>

          {inHouseSubMode === 'bang3' ? (
            <InHouseCostingPanel
              onSaveProductToFirestore={handleSaveBang3Row}
              savedInHouseSheets={savedInHouseSheets}
              onDeleteSavedSheet={handleDelete}
              onSendToSales={hasPermission('sales') ? onSendToSales : undefined}
            />
          ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Inputs Form */}
        <form onSubmit={handleSave} className="lg:col-span-7 bg-white border border-[#E2E6DF] rounded-xl p-6 space-y-5">

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172318] mb-1">
                {lang === 'vi' ? 'Tên phương án / Bảng tính' : 'Costing Sheet Title'} *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.name}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={lang === 'vi' ? 'VD: Xoài sấy dẻo Q4 - 2026' : 'e.g. Soft-Dried Mango Q4'}
                className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172318] mb-1">
                {lang === 'vi' ? 'Liên kết sản phẩm (tùy chọn)' : 'Linked Product (optional)'}
              </label>
              <select
                value={productId}
                onChange={(e) => {
                  setProductId(e.target.value);
                  const p = products.find((x) => x.id === e.target.value);
                  if (p && !title) setTitle(p.name);
                }}
                className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
              >
                <option value="">{lang === 'vi' ? '-- Không liên kết --' : '-- Standalone --'}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <>
              <div className="pt-3 border-t border-[#E2E6DF] space-y-3">
                <div className="text-xs font-semibold text-[#315C32]">
                  {lang === 'vi' ? '1. Nguyên liệu tươi & Tỷ lệ sấy' : '1. Fresh Fruit & Drying Yield Ratio'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {lang === 'vi' ? 'Tỷ lệ tươi / khô (kg tươi : 1kg khô)' : 'Fresh/Dried Ratio (kg:1)'}
                    </label>
                    <input
                      type="number"
                      min={0.5}
                      step="0.1"
                      value={freshToDriedRatio}
                      onChange={(e) => setFreshToDriedRatio(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {lang === 'vi' ? 'Giá trái cây tươi (VNĐ/kg)' : 'Fresh Fruit Price (VND/kg)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={freshFruitPriceVnd}
                      onChange={(e) => setFreshFruitPriceVnd(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {lang === 'vi' ? 'Hao hụt sơ chế (%)' : 'Trimming Waste (%)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={90}
                      step="0.5"
                      value={wastePercent}
                      onChange={(e) => setWastePercent(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                </div>
                {batches.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                    <span className="text-[11px] font-semibold text-[#5A6B5C] whitespace-nowrap">
                      {lang === 'vi'
                        ? 'Lấy giá thu mua thực tế:'
                        : 'Pick from Procurement Batches:'}
                    </span>
                    <select
                      value=""
                      onChange={(e) => {
                        const batch = batches.find((b) => b.id === e.target.value);
                        if (batch) {
                          setFreshFruitPriceVnd(batch.unitPriceVnd);
                        }
                      }}
                      className="w-full sm:flex-1 px-2.5 py-1.5 text-xs border border-[#E2E6DF] rounded-lg bg-[#FAFBF9] focus:outline-none focus:border-[#315C32] cursor-pointer"
                    >
                      <option value="">
                        {lang === 'vi'
                          ? '-- Chọn lô thu mua trái cây tươi gần đây --'
                          : '-- Select recent fresh fruit batch --'}
                      </option>
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.batchCode} · {b.fruitType} · {formatVnd(b.unitPriceVnd, lang)}/kg ({b.purchaseDate})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#E2E6DF] space-y-3">
                <div className="text-xs font-semibold text-[#315C32]">
                  {lang === 'vi'
                    ? '2. Chi phí chế biến, bao bì & vận hành (VNĐ/kg thành phẩm)'
                    : '2. Processing, Packaging & Operations (VND/kg finished)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {lang === 'vi' ? 'Phụ gia / Đường' : 'Additives / Sugar'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={additivesCostVnd}
                      onChange={(e) => setAdditivesCostVnd(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {lang === 'vi' ? 'Bao bì & Nhãn' : 'Packaging & Labels'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={packagingCostVnd}
                      onChange={(e) => setPackagingCostVnd(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {lang === 'vi' ? 'Nhân công trực tiếp' : 'Direct Labor'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={laborCostVnd}
                      onChange={(e) => setLaborCostVnd(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {lang === 'vi' ? 'Điện & Vận hành máy sấy' : 'Electricity & Drying Ops'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={electricityOpsCostVnd}
                      onChange={(e) => setElectricityOpsCostVnd(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {lang === 'vi' ? 'Chi phí khác / Khấu hao' : 'Other Overhead'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={otherOverheadVnd}
                      onChange={(e) => setOtherOverheadVnd(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                </div>
              </div>
          </>

          <div className="pt-3 border-t border-[#E2E6DF] space-y-3">
            <div className="text-xs font-semibold text-[#315C32]">
              {lang === 'vi' ? '3. Thuế & Biên lợi nhuận mục tiêu' : '3. Taxes & Target Profit Margin'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Thuế VAT (%)' : 'VAT (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={vatPercent}
                  onChange={(e) => setVatPercent(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Thuế TNDN (%)' : 'Corporate Tax CIT (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={citPercent}
                  onChange={(e) => setCitPercent(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Biên lợi nhuận ròng (%)' : 'Target Net Margin (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={85}
                  step="0.5"
                  value={targetMarginPercent}
                  onChange={(e) => setTargetMarginPercent(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172318] mb-1">{t.notes}</label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.notes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-[#315C32] font-medium">
              {savedNotice ? t.savedSuccess : ''}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? t.loading : editingId ? t.save : lang === 'vi' ? 'Lưu bảng tính' : 'Save Costing Sheet'}</span>
            </button>
          </div>
        </form>

        {/* Right Live Output Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#E2E6DF] rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#315C32]">
                <Calculator className="w-4 h-4" />
                <span>{lang === 'vi' ? 'Kết quả tính giá thành / 1 kg' : 'Cost & Price Output / 1 kg'}</span>
              </div>
              <span className="text-xs font-medium text-[#5A6B5C]">
                {lang === 'vi' ? 'Tự chế biến' : 'In-House'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                <div className="text-xs text-[#5A6B5C]">
                  {lang === 'vi' ? 'Tổng giá vốn sản xuất' : 'Total Production Cost'}
                </div>
                <div className="font-display text-xl font-bold font-mono-num text-[#172318] mt-1">
                  {formatVnd(calc.totalProductionCostVnd, lang)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#EEF6E2] border border-[#8DBF45]/50">
                <div className="text-xs text-[#315C32] font-semibold">
                  {lang === 'vi' ? 'Giá bán đề xuất (Chưa VAT)' : 'Suggested Price (Excl. VAT)'}
                </div>
                <div className="font-display text-xl font-bold font-mono-num text-[#315C32] mt-1">
                  {formatVnd(calc.suggestedPreTaxPriceVnd, lang)}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#315C32] text-white flex items-center justify-between">
              <div>
                <div className="text-xs text-[#C8E89A]">
                  {lang === 'vi'
                    ? `Giá bán đề xuất (Đã gồm VAT ${vatPercent}%)`
                    : `Suggested Price (Incl. ${vatPercent}% VAT)`}
                </div>
                <div className="font-display text-2xl font-extrabold font-mono-num mt-0.5">
                  {formatVnd(calc.suggestedVatPriceVnd, lang)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-white/80">{lang === 'vi' ? 'Lợi nhuận ròng/kg' : 'Net Profit/kg'}</div>
                <div className="font-mono-num font-bold text-[#8DBF45]">
                  {formatVnd(calc.netProfitVnd, lang)}
                </div>
              </div>
            </div>

            {/* Composition Bar */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#172318]">
                {lang === 'vi' ? 'Cơ cấu giá bán trước VAT' : 'Pre-VAT Price Composition'}
              </div>
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-[#F1F3EE]">
                <div
                  style={{ width: `${(calc.baseSourceCost / barTotal) * 100}%` }}
                  className="bg-[#315C32]"
                />
                <div
                  style={{ width: `${(calc.secondaryCost / barTotal) * 100}%` }}
                  className="bg-[#6A994E]"
                />
                <div
                  style={{ width: `${(calc.citAmountVnd / barTotal) * 100}%` }}
                  className="bg-amber-500"
                />
                <div
                  style={{ width: `${(calc.netProfitVnd / barTotal) * 100}%` }}
                  className="bg-[#8DBF45]"
                />
              </div>

              <div className="space-y-1.5 text-xs pt-2">
                <div className="flex justify-between">
                  <span className="text-[#5A6B5C]">
                    {lang === 'vi' ? 'Nguyên liệu tươi (kèm hao hụt)' : 'Fresh Fruit (incl. waste)'}
                  </span>
                  <span className="font-mono-num font-semibold">{formatVnd(calc.baseSourceCost, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A6B5C]">
                    {lang === 'vi'
                      ? 'Phụ gia, bao bì, nhân công & điện'
                      : 'Additives, Packaging, Labor & Ops'}
                  </span>
                  <span className="font-mono-num font-semibold">{formatVnd(calc.secondaryCost, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A6B5C]">
                    {lang === 'vi' ? `Thuế TNDN ước tính (${citPercent}%)` : `Est. CIT (${citPercent}%)`}
                  </span>
                  <span className="font-mono-num font-semibold">{formatVnd(calc.citAmountVnd, lang)}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-[#E2E6DF]">
                  <span className="font-semibold text-[#315C32]">
                    {lang === 'vi' ? 'Lợi nhuận ròng mục tiêu' : 'Target Net Profit'}
                  </span>
                  <span className="font-mono-num font-bold text-[#315C32]">{formatVnd(calc.netProfitVnd, lang)}</span>
                </div>
              </div>
            </div>

            {/* Cross-Module Quick Actions */}
            {(hasPermission('products_pricing') || (hasPermission('sales') && onSendToSales)) && (
              <div className="pt-3 border-t border-[#E2E6DF] space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {hasPermission('products_pricing') && (
                    <button
                      type="button"
                      disabled={!productId || syncingPrice}
                      onClick={handleSyncToInternalPricing}
                      title={
                        !productId
                          ? lang === 'vi'
                            ? 'Chọn sản phẩm liên kết ở form bên trái trước'
                            : 'Select a linked product on the left first'
                          : ''
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#315C32] text-[#315C32] bg-white hover:bg-[#EEF6E2] disabled:opacity-50 text-xs font-semibold cursor-pointer"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {syncingPrice
                          ? t.loading
                          : lang === 'vi'
                          ? 'Áp dụng sang Bảng giá nội bộ'
                          : 'Sync to Internal Pricing'}
                      </span>
                    </button>
                  )}
                  {hasPermission('sales') && onSendToSales && (
                    <button
                      type="button"
                      onClick={handleSendQuickToSales}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#315C32] text-white hover:bg-[#244625] text-xs font-semibold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lang === 'vi' ? 'Lập báo giá Sales' : 'Create Sales Quote'}
                      </span>
                    </button>
                  )}
                </div>
                {!productId && hasPermission('products_pricing') && (
                  <p className="text-[11px] text-[#5A6B5C]">
                    {lang === 'vi'
                      ? 'Chọn mục "Liên kết sản phẩm" bên trái để đồng bộ trực tiếp giá vốn & giá sỉ sang Bảng giá nội bộ.'
                      : 'Select a Linked Product on the left to sync prices into Internal Pricing.'}
                  </p>
                )}
                {priceSyncNotice && (
                  <div className="p-2.5 rounded-lg bg-[#EEF6E2] border border-[#8DBF45]/50 text-xs text-[#315C32] font-medium">
                    {priceSyncNotice}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Saved Sheets */}
          <div className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E6DF] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#172318]">
                <FileSpreadsheet className="w-4 h-4 text-[#315C32]" />
                <span>{lang === 'vi' ? 'Bảng tính đã lưu' : 'Saved Costing Sheets'}</span>
              </div>
              <span className="text-xs font-mono-num text-[#5A6B5C]">{savedInHouseSheets.length}</span>
            </div>
            {loading ? (
              <div className="p-6 text-center text-xs text-[#5A6B5C]">{t.loading}</div>
            ) : savedInHouseSheets.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#5A6B5C]">
                {lang === 'vi' ? 'Chưa có bảng tính nào được lưu.' : 'No saved costing sheets yet.'}
              </div>
            ) : (
              <div className="divide-y divide-[#E2E6DF] max-h-80 overflow-y-auto">
                {savedInHouseSheets.map((s) => {
                  const mode = s.costingSourceMode || 'in_house';
                  return (
                    <div
                      key={s.id}
                      className={`px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FAFBF9] ${
                        editingId === s.id ? 'bg-[#EEF6E2]/50' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => loadSheetIntoCalculator(s)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-sm font-semibold text-[#172318] truncate">
                          {s.title}
                        </div>
                        <div className="text-xs text-[#5A6B5C]">
                          {mode === 'external_supplier'
                            ? lang === 'vi'
                              ? `Nhập NCC ngoài${s.externalSupplierName ? ` · ${s.externalSupplierName}` : ''}`
                              : `External${s.externalSupplierName ? ` · ${s.externalSupplierName}` : ''}`
                            : lang === 'vi'
                            ? 'Tự chế biến'
                            : 'In-House'}
                        </div>
                        <div className="text-xs text-[#5A6B5C] font-mono-num">
                          {lang === 'vi' ? 'Giá vốn: ' : 'Cost: '}
                          {formatVnd(s.totalProductionCostVnd, lang)} · {lang === 'vi' ? 'Đề xuất: ' : 'Sell: '}
                          {formatVnd(s.suggestedPreTaxPriceVnd, lang)} · {formatNumber(s.targetMarginPercent, 1)}%
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {hasPermission('sales') && onSendToSales && (
                          <button
                            type="button"
                            title={lang === 'vi' ? 'Lập báo giá Sales' : 'Send to Sales'}
                            onClick={() => {
                              const linkedProd = s.productId ? products.find((p) => p.id === s.productId) : undefined;
                              onSendToSales({
                                customerName: '',
                                contactInfo: '',
                                customerType: 'domestic_wholesale',
                                currency: 'VND',
                                notes: s.notes || s.title,
                                items: [
                                  {
                                    productId: linkedProd?.id || '',
                                    productName: linkedProd?.name || s.title,
                                    quantityKg: 100,
                                    unitSellPrice: Math.round(s.suggestedPreTaxPriceVnd),
                                    unitCostPrice: Math.round(s.totalProductionCostVnd),
                                  },
                                ],
                              });
                            }}
                            className="p-1.5 rounded-lg border border-[#315C32]/40 bg-[#EEF6E2] text-[#315C32] hover:bg-[#315C32] hover:text-white cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(s.id)}
                          className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
          )}
        </div>
      )}
    </div>
  );
};
