import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, Edit3, Trash2, Printer, TrendingUp } from 'lucide-react';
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
import { formatVnd, formatUsd, formatNumber } from '../../i18n';
import {
  COMPANY_LOGO_URL,
  FIELD_LIMITS,
  type CostingSheet,
  type DriedProduct,
  type ProductInternalPrice,
  type SalesQuote,
  type SalesQuoteItem,
  type SalesQuoteStatus,
} from '../../types';
import { getExternalFormulaItemsFromStorage } from './ExternalSupplierCostingPanel';
import { getInHouseFormulaItemsFromStorage } from './InHouseCostingPanel';

const STATUS_LABELS: Record<SalesQuoteStatus, { vi: string; en: string; cls: string }> = {
  draft: { vi: 'Nháp', en: 'Draft', cls: 'text-[#5A6B5C]' },
  sent: { vi: 'Đã gửi khách', en: 'Sent', cls: 'text-amber-700' },
  confirmed: { vi: 'Đã chốt đơn', en: 'Confirmed', cls: 'text-[#315C32]' },
  cancelled: { vi: 'Đã hủy', en: 'Cancelled', cls: 'text-red-700' },
};

const PACKAGING_SPEC_PRESETS = [
  { vi: 'Hàng xá · Thùng 10kg', en: 'Bulk · 10kg carton' },
  { vi: 'Hàng xá · Thùng 5kg', en: 'Bulk · 5kg carton' },
  { vi: 'Hàng xá · Bao 20kg', en: 'Bulk · 20kg bag' },
  { vi: 'Túi 100g', en: '100g pouch' },
  { vi: 'Túi 150g', en: '150g pouch' },
  { vi: 'Túi 200g', en: '200g pouch' },
  { vi: 'Túi 250g', en: '250g pouch' },
  { vi: 'Túi 500g', en: '500g pouch' },
  { vi: 'Túi 1kg', en: '1kg pouch' },
  { vi: 'Hộp quà 500g', en: '500g gift box' },
];

export interface SalesQuoteDraftInput {
  customerName: string;
  contactInfo: string;
  notes: string;
  customerType?: 'domestic_wholesale' | 'export';
  currency?: 'VND' | 'USD';
  exchangeRate?: number;
  items?: SalesQuoteItem[];
  estimatedQuantityKg?: number;
  requestedProductsHint?: string;
}

interface SalesModuleProps {
  initialDraft?: SalesQuoteDraftInput | null;
  onConsumeDraft?: () => void;
}

export const SalesModule: React.FC<SalesModuleProps> = ({ initialDraft, onConsumeDraft }) => {
  const { lang, t, firebaseUser, companyProfile } = useApp();
  const [quotes, setQuotes] = useState<SalesQuote[]>([]);
  const [products, setProducts] = useState<DriedProduct[]>([]);
  const [internalPrices, setInternalPrices] = useState<Record<string, ProductInternalPrice>>({});
  const [costingSheets, setCostingSheets] = useState<CostingSheet[]>([]);
  const [selectedCostingId, setSelectedCostingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Quote Form Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SalesQuote | null>(null);
  const [quoteNumber, setQuoteNumber] = useState('');
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerType, setCustomerType] = useState<'domestic_wholesale' | 'export'>('domestic_wholesale');
  const [contactInfo, setContactInfo] = useState('');
  const [currency, setCurrency] = useState<'VND' | 'USD'>('VND');
  const [exchangeRate, setExchangeRate] = useState(25400);
  const [items, setItems] = useState<SalesQuoteItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [shippingFee, setShippingFee] = useState(0);
  const [status, setStatus] = useState<SalesQuoteStatus>('draft');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Printable Preview Modal
  const [previewQuote, setPreviewQuote] = useState<SalesQuote | null>(null);

  const externalFormulaItems = useMemo(
    () => (modalOpen ? getExternalFormulaItemsFromStorage() : []),
    [modalOpen],
  );
  const inHouseFormulaItems = useMemo(
    () => (modalOpen ? getInHouseFormulaItemsFromStorage() : []),
    [modalOpen],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [quoteSnap, prodSnap, priceSnap, sheetSnap] = await Promise.all([
        getDocs(query(collection(db, 'sales_quotes'), orderBy('quoteDate', 'desc'), limit(150))),
        getDocs(query(collection(db, 'products'), limit(100))),
        getDocs(query(collection(db, 'product_internal_prices'), limit(100))),
        getDocs(query(collection(db, 'costing_sheets'), orderBy('updatedAt', 'desc'), limit(100))),
      ]);
      setQuotes(quoteSnap.docs.map((d) => ({ ...(d.data() as Omit<SalesQuote, 'id'>), id: d.id })));
      setProducts(prodSnap.docs.map((d) => ({ ...(d.data() as Omit<DriedProduct, 'id'>), id: d.id })));
      const pMap: Record<string, ProductInternalPrice> = {};
      priceSnap.docs.forEach((d) => {
        pMap[d.id] = d.data() as ProductInternalPrice;
      });
      setInternalPrices(pMap);
      setCostingSheets(sheetSnap.docs.map((d) => ({ ...(d.data() as Omit<CostingSheet, 'id'>), id: d.id })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'sales_quotes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return quotes.filter((sq) => {
      if (statusFilter !== 'all' && sq.status !== statusFilter) return false;
      if (q) {
        const hay = `${sq.quoteNumber} ${sq.customerName} ${sq.contactInfo} ${sq.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [quotes, searchTerm, statusFilter]);

  const kpis = useMemo(() => {
    const active = filtered.filter((q) => q.status !== 'cancelled');
    const confirmed = filtered.filter((q) => q.status === 'confirmed');
    const totalQuotedVnd = active.reduce(
      (sum, q) => sum + (q.currency === 'USD' ? q.totalRevenue * (q.exchangeRate || 25400) : q.totalRevenue),
      0
    );
    const confirmedRevVnd = confirmed.reduce(
      (sum, q) => sum + (q.currency === 'USD' ? q.totalRevenue * (q.exchangeRate || 25400) : q.totalRevenue),
      0
    );
    const estProfitVnd = active.reduce(
      (sum, q) => sum + (q.currency === 'USD' ? q.estimatedProfit * (q.exchangeRate || 25400) : q.estimatedProfit),
      0
    );
    const marginPct = totalQuotedVnd > 0 ? (estProfitVnd / totalQuotedVnd) * 100 : 0;
    return { totalQuotedVnd, confirmedRevVnd, estProfitVnd, marginPct };
  }, [filtered]);

  const totals = useMemo(() => {
    const subtotalRev = items.reduce((s, it) => s + (Number(it.quantityKg) || 0) * (Number(it.unitSellPrice) || 0), 0);
    const totalCost = items.reduce((s, it) => s + (Number(it.quantityKg) || 0) * (Number(it.unitCostPrice) || 0), 0);
    const totalRevenue = Math.max(0, subtotalRev - (Number(discountAmount) || 0) + (Number(shippingFee) || 0));
    const estimatedProfit = totalRevenue - totalCost - (Number(shippingFee) || 0);
    return { totalRevenue, totalCost, estimatedProfit };
  }, [items, discountAmount, shippingFee]);

  const openModal = (q?: SalesQuote) => {
    if (q) {
      setEditing(q);
      setQuoteNumber(q.quoteNumber);
      setQuoteDate(q.quoteDate);
      setValidUntil(q.validUntil);
      setCustomerName(q.customerName);
      setCustomerType(q.customerType);
      setContactInfo(q.contactInfo);
      setCurrency(q.currency);
      setExchangeRate(q.exchangeRate || 25400);
      setItems(
        q.items.length > 0
          ? q.items.map((it) => ({ ...it, packagingSpec: it.packagingSpec || '' }))
          : [{ productId: '', productName: '', packagingSpec: '', quantityKg: 100, unitSellPrice: 0, unitCostPrice: 0 }],
      );
      setDiscountAmount(q.discountAmount || 0);
      setShippingFee(q.shippingFee || 0);
      setStatus(q.status);
      setNotes(q.notes);
    } else {
      const today = new Date();
      const valid = new Date(today.getTime() + 14 * 86400000);
      setEditing(null);
      setQuoteNumber(`BG-${today.toISOString().slice(2, 7).replace('-', '')}-${Math.floor(100 + Math.random() * 899)}`);
      setQuoteDate(today.toISOString().slice(0, 10));
      setValidUntil(valid.toISOString().slice(0, 10));
      setCustomerName('');
      setCustomerType('domestic_wholesale');
      setContactInfo('');
      setCurrency('VND');
      setExchangeRate(25400);
      const firstProd = products[0];
      const firstPr = firstProd ? internalPrices[firstProd.id] : undefined;
      setItems([
        {
          productId: firstProd?.id || '',
          productName: firstProd?.name || '',
          packagingSpec: firstProd?.packagingSpec || '',
          quantityKg: 100,
          unitSellPrice: firstPr?.wholesaleTier1Vnd || 0,
          unitCostPrice: firstPr?.costPriceVnd || 0,
        },
      ]);
      setDiscountAmount(0);
      setShippingFee(0);
      setStatus('draft');
      setNotes('');
    }
    setModalOpen(true);
  };

  useEffect(() => {
    if (!initialDraft || loading) return;
    const today = new Date();
    const valid = new Date(today.getTime() + 14 * 86400000);
    const nextCurr = initialDraft.currency || 'VND';
    const nextRate = initialDraft.exchangeRate || 25400;
    setEditing(null);
    setQuoteNumber(`BG-${today.toISOString().slice(2, 7).replace('-', '')}-${Math.floor(100 + Math.random() * 899)}`);
    setQuoteDate(today.toISOString().slice(0, 10));
    setValidUntil(valid.toISOString().slice(0, 10));
    setCustomerName(initialDraft.customerName);
    setCustomerType(initialDraft.customerType || (nextCurr === 'USD' ? 'export' : 'domestic_wholesale'));
    setContactInfo(initialDraft.contactInfo);
    setCurrency(nextCurr);
    setExchangeRate(nextRate);
    if (initialDraft.items && initialDraft.items.length > 0) {
      setItems(initialDraft.items.map((it) => ({ ...it, packagingSpec: it.packagingSpec || '' })));
    } else {
      const hint = (initialDraft.requestedProductsHint || '').toLowerCase();
      const matched =
        (hint
          ? products.filter(
              (p) =>
                hint.includes(p.name.toLowerCase()) ||
                (p.fruitGroup && hint.includes(p.fruitGroup.toLowerCase())),
            )
          : []) || [];
      const picks = matched.length > 0 ? matched : products[0] ? [products[0]] : [];
      const qty =
        initialDraft.estimatedQuantityKg && initialDraft.estimatedQuantityKg > 0
          ? initialDraft.estimatedQuantityKg
          : 100;
      if (picks.length > 0) {
        setItems(
          picks.map((p) => {
            const pr = internalPrices[p.id];
            return {
              productId: p.id,
              productName: p.name,
              packagingSpec: p.packagingSpec || '',
              quantityKg: Math.round(qty / picks.length),
              unitSellPrice:
                nextCurr === 'USD' ? pr?.exportFobUsd || 0 : pr?.wholesaleTier1Vnd || 0,
              unitCostPrice:
                nextCurr === 'USD'
                  ? Number(((pr?.costPriceVnd || 0) / Math.max(1, nextRate)).toFixed(2))
                  : pr?.costPriceVnd || 0,
            };
          }),
        );
      } else {
        setItems([
          {
            productId: '',
            productName: initialDraft.requestedProductsHint || '',
            packagingSpec: '',
            quantityKg: qty,
            unitSellPrice: 0,
            unitCostPrice: 0,
          },
        ]);
      }
    }
    setDiscountAmount(0);
    setShippingFee(0);
    setStatus('draft');
    setNotes(initialDraft.notes);
    setSelectedCostingId('');
    setModalOpen(true);
    onConsumeDraft?.();
  }, [initialDraft, loading, products, internalPrices, onConsumeDraft]);

  const updateItem = (idx: number, patch: Partial<SalesQuoteItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleCurrencyChange = (nextCurr: 'VND' | 'USD') => {
    if (nextCurr === currency) return;
    const rate = Math.max(1, Number(exchangeRate) || 25400);
    setItems((prev) =>
      prev.map((it) => {
        if (nextCurr === 'USD') {
          return {
            ...it,
            unitSellPrice: Number((it.unitSellPrice / rate).toFixed(2)),
            unitCostPrice: Number((it.unitCostPrice / rate).toFixed(2)),
          };
        }
        return {
          ...it,
          unitSellPrice: Math.round(it.unitSellPrice * rate),
          unitCostPrice: Math.round(it.unitCostPrice * rate),
        };
      }),
    );
    setDiscountAmount((prev) =>
      nextCurr === 'USD' ? Number((prev / rate).toFixed(2)) : Math.round(prev * rate),
    );
    setShippingFee((prev) =>
      nextCurr === 'USD' ? Number((prev / rate).toFixed(2)) : Math.round(prev * rate),
    );
    setCurrency(nextCurr);
  };

  const applyPriceTier = (
    idx: number,
    prodId: string,
    tier: 'tier1' | 'tier2' | 'retail' | 'export_fob',
  ) => {
    const pr = internalPrices[prodId];
    if (!pr) return;
    const rate = Math.max(1, Number(exchangeRate) || 25400);
    let sellVnd = pr.wholesaleTier1Vnd;
    if (tier === 'tier2') sellVnd = pr.wholesaleTier2Vnd;
    if (tier === 'retail') sellVnd = pr.retailSuggestedVnd;
    if (tier === 'export_fob') sellVnd = pr.exportFobUsd * rate;

    const unitSellPrice =
      currency === 'USD'
        ? tier === 'export_fob'
          ? pr.exportFobUsd
          : Number((sellVnd / rate).toFixed(2))
        : Math.round(sellVnd);
    const unitCostPrice =
      currency === 'USD'
        ? Number((pr.costPriceVnd / rate).toFixed(2))
        : Math.round(pr.costPriceVnd);
    updateItem(idx, { unitSellPrice, unitCostPrice });
  };

  const handleImportCostingSheet = (optionValue: string) => {
    if (!optionValue) return;
    const rate = Math.max(1, Number(exchangeRate) || 25400);
    let newItem: SalesQuoteItem | null = null;

    if (optionValue.startsWith('sheet:')) {
      const sheetId = optionValue.slice(6);
      const sheet = costingSheets.find((s) => s.id === sheetId);
      if (sheet) {
        const linkedProd = sheet.productId ? products.find((p) => p.id === sheet.productId) : undefined;
        newItem = {
          productId: linkedProd?.id || '',
          productName: linkedProd?.name || sheet.title,
          packagingSpec: linkedProd?.packagingSpec || '',
          quantityKg: 100,
          unitSellPrice:
            currency === 'USD'
              ? Number((sheet.suggestedPreTaxPriceVnd / rate).toFixed(2))
              : Math.round(sheet.suggestedPreTaxPriceVnd),
          unitCostPrice:
            currency === 'USD'
              ? Number((sheet.totalProductionCostVnd / rate).toFixed(2))
              : Math.round(sheet.totalProductionCostVnd),
        };
      }
    } else if (optionValue.startsWith('ext:')) {
      const key = optionValue.slice(4);
      const ext = externalFormulaItems.find((x) => x.key === key);
      if (ext) {
        newItem = {
          productId: '',
          productName: ext.productName,
          packagingSpec: ext.packagingSpec,
          quantityKg: ext.quantityKg || 100,
          unitSellPrice:
            currency === 'USD' ? ext.sellExportUsdKg : ext.sellNoVatVndKg,
          unitCostPrice:
            currency === 'USD'
              ? Number((ext.costVndKg / rate).toFixed(2))
              : ext.costVndKg,
        };
      }
    } else if (optionValue.startsWith('inhouse:')) {
      const id = optionValue.slice(8);
      const inh = inHouseFormulaItems.find((x) => x.id === id);
      if (inh) {
        newItem = {
          productId: '',
          productName: inh.productName,
          packagingSpec: inh.packagingSpec,
          quantityKg: 100,
          unitSellPrice:
            currency === 'USD' ? inh.sellPerKgUsd : inh.sellPerKgVnd,
          unitCostPrice:
            currency === 'USD'
              ? Number((inh.costPerKgVnd / rate).toFixed(2))
              : inh.costPerKgVnd,
        };
      }
    }

    if (!newItem) return;
    setItems((prev) => {
      const onlyPlaceholder =
        prev.length === 1 && prev[0].unitSellPrice === 0 && prev[0].unitCostPrice === 0;
      return onlyPlaceholder ? [newItem!] : [...prev.slice(0, 29), newItem!];
    });
    setSelectedCostingId('');
  };

  const handleSelectItemProduct = (idx: number, prodId: string) => {
    const p = products.find((x) => x.id === prodId);
    const pr = internalPrices[prodId];
    if (!p) {
      updateItem(idx, { productId: '' });
      return;
    }
    const rate = Math.max(1, Number(exchangeRate) || 25400);
    const sellPrice =
      currency === 'USD'
        ? pr?.exportFobUsd || 0
        : pr?.wholesaleTier1Vnd || 0;
    const costPrice =
      currency === 'USD'
        ? Number(((pr?.costPriceVnd || 0) / rate).toFixed(2))
        : pr?.costPriceVnd || 0;

    updateItem(idx, {
      productId: p.id,
      productName: p.name,
      packagingSpec: p.packagingSpec || items[idx]?.packagingSpec || '',
      unitSellPrice: sellPrice,
      unitCostPrice: costPrice,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || items.length === 0) return;
    setSaving(true);
    try {
      const sanitizedItems = items.slice(0, 30).map((it) => ({
        productId: (it.productId || '').slice(0, 128),
        productName: (it.productName || 'Sản phẩm').slice(0, 160),
        packagingSpec: (it.packagingSpec || '').trim().slice(0, 120),
        quantityKg: Math.max(0, Number(it.quantityKg) || 0),
        unitSellPrice: Math.max(0, Number(it.unitSellPrice) || 0),
        unitCostPrice: Math.max(0, Number(it.unitCostPrice) || 0),
      }));

      const payload = {
        quoteNumber: quoteNumber.trim().slice(0, 50),
        quoteDate: quoteDate.slice(0, 20),
        validUntil: validUntil.slice(0, 20),
        customerName: customerName.trim().slice(0, FIELD_LIMITS.name),
        customerType,
        contactInfo: contactInfo.trim().slice(0, 200),
        currency,
        exchangeRate: Math.max(1, Number(exchangeRate) || 25400),
        items: sanitizedItems,
        discountAmount: Math.max(0, Number(discountAmount) || 0),
        shippingFee: Math.max(0, Number(shippingFee) || 0),
        totalRevenue: Number(totals.totalRevenue.toFixed(2)),
        totalCost: Number(totals.totalCost.toFixed(2)),
        estimatedProfit: Number(totals.estimatedProfit.toFixed(2)),
        status,
        notes: notes.trim().slice(0, FIELD_LIMITS.notes),
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, 'sales_quotes', editing.id), payload);
      } else {
        await addDoc(collection(db, 'sales_quotes'), {
          ...payload,
          createdAt: serverTimestamp(),
          createdBy: firebaseUser.uid,
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'sales_quotes');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (quote: SalesQuote, nextStatus: SalesQuoteStatus) => {
    try {
      await updateDoc(doc(db, 'sales_quotes', quote.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sales_quotes/${quote.id}`);
    }
  };

  const handleSeedSamples = async () => {
    if (!firebaseUser || quotes.length > 0) return;
    setSeeding(true);
    try {
      const today = new Date();
      const dateStr = today.toISOString().slice(0, 10);
      const validStr = new Date(today.getTime() + 14 * 86400000).toISOString().slice(0, 10);
      const samples = [
        {
          quoteNumber: 'BG-2612-101',
          quoteDate: dateStr,
          validUntil: validStr,
          customerName: 'Công ty Thực Phẩm Xanh Sài Gòn',
          customerType: 'domestic_wholesale' as const,
          contactInfo: '0903 445 778 · purchasing@tpvgreen.vn',
          currency: 'VND' as const,
          exchangeRate: 25400,
          items: [
            {
              productId: products[0]?.id || '',
              productName: products[0]?.name || 'Xoài Sấy Dẻo Tự Nhiên',
              quantityKg: 250,
              unitSellPrice: 215000,
              unitCostPrice: 165000,
            },
            {
              productId: products[1]?.id || '',
              productName: products[1]?.name || 'Thanh Long Đỏ Sấy Dẻo',
              quantityKg: 150,
              unitSellPrice: 195000,
              unitCostPrice: 145000,
            },
          ],
          discountAmount: 1500000,
          shippingFee: 800000,
          totalRevenue: 82300000,
          totalCost: 63000000,
          estimatedProfit: 18500000,
          status: 'confirmed' as SalesQuoteStatus,
          notes: 'Giao hàng thùng 10kg, thanh toán 50% cọc khi chốt đơn.',
        },
        {
          quoteNumber: 'BG-2612-102',
          quoteDate: dateStr,
          validUntil: validStr,
          customerName: 'Kobe Tropical Imports Co., Ltd',
          customerType: 'export' as const,
          contactInfo: 'tanaka@kobetropical.jp',
          currency: 'USD' as const,
          exchangeRate: 25400,
          items: [
            {
              productId: products[0]?.id || '',
              productName: products[0]?.name || 'Xoài Sấy Dẻo Tự Nhiên',
              quantityKg: 1000,
              unitSellPrice: 9.8,
              unitCostPrice: 6.5,
            },
          ],
          discountAmount: 0,
          shippingFee: 450,
          totalRevenue: 10250,
          totalCost: 6500,
          estimatedProfit: 3300,
          status: 'sent' as SalesQuoteStatus,
          notes: 'FOB Cat Lai Port, bao bì túi zip 250g xuất khẩu Nhật Bản.',
        },
        {
          quoteNumber: 'BG-2612-103',
          quoteDate: dateStr,
          validUntil: validStr,
          customerName: 'Hệ thống Siêu thị Đặc Sản Miền Tây',
          customerType: 'domestic_wholesale' as const,
          contactInfo: '0918 332 901 · Zalo: Đặc sản Miền Tây',
          currency: 'VND' as const,
          exchangeRate: 25400,
          items: [
            {
              productId: products[2]?.id || '',
              productName: products[2]?.name || 'Thơm / Dứa Khoanh Sấy Dẻo',
              quantityKg: 120,
              unitSellPrice: 185000,
              unitCostPrice: 135000,
            },
          ],
          discountAmount: 0,
          shippingFee: 350000,
          totalRevenue: 22550000,
          totalCost: 16200000,
          estimatedProfit: 6000000,
          status: 'draft' as SalesQuoteStatus,
          notes: 'Đang chờ xác nhận mẫu đóng gói 200g.',
        },
      ];
      await Promise.all(
        samples.map((s) =>
          addDoc(collection(db, 'sales_quotes'), {
            ...s,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: firebaseUser.uid,
          })
        )
      );
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'sales_quotes');
    } finally {
      setSeeding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteDoc(doc(db, 'sales_quotes', id));
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sales_quotes/${id}`);
    }
  };

  const fmtMoney = (amt: number, curr: 'VND' | 'USD') =>
    curr === 'USD' ? formatUsd(amt) : formatVnd(amt, lang);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#172318]">
            {lang === 'vi' ? 'Sales — Báo giá Sỉ / Xuất khẩu & Lợi nhuận' : 'Sales Quotations & Profit Tracking'}
          </h2>
          <p className="text-sm text-[#5A6B5C] mt-0.5">
            {lang === 'vi'
              ? 'Lập phiếu báo giá cho khách sỉ nội địa & đối tác xuất khẩu, tính toán doanh thu và biên lợi nhuận gộp.'
              : 'Create domestic wholesale & export quotations with revenue and estimated gross margin tracking.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'vi' ? 'Lập phiếu báo giá' : 'New Quotation'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="no-print grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
          <div className="text-xs text-[#5A6B5C]">{lang === 'vi' ? 'Tổng giá trị đang báo giá' : 'Active Quoted Value'}</div>
          <div className="font-display text-xl font-bold font-mono-num text-[#172318] mt-1">
            {formatVnd(kpis.totalQuotedVnd, lang)}
          </div>
        </div>
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
          <div className="text-xs text-[#5A6B5C]">{lang === 'vi' ? 'Doanh thu đã chốt đơn' : 'Confirmed Revenue'}</div>
          <div className="font-display text-xl font-bold font-mono-num text-[#315C32] mt-1">
            {formatVnd(kpis.confirmedRevVnd, lang)}
          </div>
        </div>
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
          <div className="text-xs text-[#5A6B5C]">{lang === 'vi' ? 'Lợi nhuận gộp ước tính' : 'Est. Gross Profit'}</div>
          <div className="font-display text-xl font-bold font-mono-num text-[#315C32] mt-1">
            {formatVnd(kpis.estProfitVnd, lang)}
          </div>
        </div>
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
          <div className="text-xs text-[#5A6B5C]">{lang === 'vi' ? 'Biên lợi nhuận bình quân' : 'Avg Gross Margin'}</div>
          <div className="font-display text-xl font-bold font-mono-num text-[#172318] mt-1">
            {formatNumber(kpis.marginPct, 1)}%
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print bg-white border border-[#E2E6DF] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
        >
          <option value="all">{lang === 'vi' ? 'Tất cả trạng thái báo giá' : 'All Quote Statuses'}</option>
          {(Object.keys(STATUS_LABELS) as SalesQuoteStatus[]).map((st) => (
            <option key={st} value={st}>
              {STATUS_LABELS[st][lang]}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="no-print bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#5A6B5C]">{t.loading}</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <TrendingUp className="w-8 h-8 text-[#5A6B5C] mx-auto" />
            <div className="font-display font-bold text-base text-[#172318]">{t.emptyTitle}</div>
            <p className="text-sm text-[#5A6B5C] max-w-md mx-auto">{t.emptyDesc}</p>
            {quotes.length === 0 && (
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
                  <th className="py-3 px-5">{lang === 'vi' ? 'Số báo giá & Ngày' : 'Quote # & Date'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Khách hàng / Kênh' : 'Customer & Channel'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Doanh thu' : 'Revenue'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Lợi nhuận ƯT' : 'Est. Profit'}</th>
                  <th className="py-3 px-4">{t.status}</th>
                  <th className="py-3 px-5 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6DF] text-sm">
                {filtered.map((q) => {
                  const margin = q.totalRevenue > 0 ? (q.estimatedProfit / q.totalRevenue) * 100 : 0;
                  return (
                    <tr key={q.id} className="hover:bg-[#FAFBF9]/80">
                      <td className="py-3.5 px-5">
                        <div className="font-mono-num font-semibold text-[#172318]">{q.quoteNumber}</div>
                        <div className="text-xs font-mono-num text-[#5A6B5C]">{q.quoteDate}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#172318]">{q.customerName}</div>
                        <div className="text-xs text-[#5A6B5C]">
                          {q.customerType === 'export'
                            ? lang === 'vi'
                              ? 'Xuất khẩu'
                              : 'Export'
                            : lang === 'vi'
                            ? 'Sỉ nội địa'
                            : 'Domestic Wholesale'}
                          {` · ${q.items.length} ${lang === 'vi' ? 'mặt hàng' : 'items'}`}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#172318] whitespace-nowrap">
                        {fmtMoney(q.totalRevenue, q.currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num whitespace-nowrap">
                        <div className="font-semibold text-[#315C32]">{fmtMoney(q.estimatedProfit, q.currency)}</div>
                        <div className="text-xs text-[#5A6B5C]">{formatNumber(margin, 1)}%</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold">
                        <select
                          value={q.status}
                          onChange={(e) => handleQuickStatusChange(q, e.target.value as SalesQuoteStatus)}
                          className={`px-2 py-1 rounded-md border border-[#E2E6DF] bg-white text-xs font-semibold focus:outline-none focus:border-[#315C32] cursor-pointer ${STATUS_LABELS[q.status].cls}`}
                        >
                          {(Object.keys(STATUS_LABELS) as SalesQuoteStatus[]).map((st) => (
                            <option key={st} value={st} className="text-[#172318]">
                              {STATUS_LABELS[st][lang]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewQuote(q)}
                            className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-[#315C32] cursor-pointer"
                            title={t.exportPrint}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openModal(q)}
                            className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-[#315C32] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(q.id)}
                            className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create/Edit Quotation Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <h3 className="font-display text-lg font-bold text-[#172318]">
                {editing
                  ? lang === 'vi'
                    ? 'Cập nhật phiếu báo giá'
                    : 'Edit Sales Quotation'
                  : lang === 'vi'
                  ? 'Lập phiếu báo giá mới'
                  : 'Create Sales Quotation'}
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Số báo giá' : 'Quote Number'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={quoteNumber}
                    onChange={(e) => setQuoteNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Ngày báo giá' : 'Quote Date'} *
                  </label>
                  <input
                    type="date"
                    required
                    value={quoteDate}
                    onChange={(e) => setQuoteDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Hiệu lực đến' : 'Valid Until'}
                  </label>
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Tên khách hàng / Doanh nghiệp' : 'Customer / Company Name'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.name}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Phân khúc' : 'Channel'}
                  </label>
                  <select
                    value={customerType}
                    onChange={(e) => setCustomerType(e.target.value as 'domestic_wholesale' | 'export')}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                  >
                    <option value="domestic_wholesale">{lang === 'vi' ? 'Khách sỉ nội địa' : 'Domestic Wholesale'}</option>
                    <option value="export">{lang === 'vi' ? 'Đối tác xuất khẩu' : 'Export Partner'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Liên hệ (SĐT / Email)' : 'Contact Info'}
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Tiền tệ' : 'Currency'}
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => handleCurrencyChange(e.target.value as 'VND' | 'USD')}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                  >
                    <option value="VND">VND</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {t.status}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as SalesQuoteStatus)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                  >
                    {(Object.keys(STATUS_LABELS) as SalesQuoteStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st][lang]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {currency === 'USD' && (
                <div className="max-w-xs">
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Tỷ giá quy đổi (VNĐ / 1 USD)' : 'Exchange Rate (VND / USD)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num"
                  />
                </div>
              )}

              {/* Line Items */}
              <div className="space-y-2.5 pt-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#172318]">
                    {lang === 'vi' ? 'Chi tiết sản phẩm báo giá' : 'Quotation Line Items'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {(costingSheets.length > 0 || externalFormulaItems.length > 0 || inHouseFormulaItems.length > 0) &&
                      items.length < 30 && (
                        <select
                          value={selectedCostingId}
                          onChange={(e) => handleImportCostingSheet(e.target.value)}
                          className="px-2.5 py-1 text-xs border border-[#315C32]/40 bg-[#EEF6E2]/60 text-[#315C32] font-semibold rounded-md focus:outline-none cursor-pointer max-w-[290px]"
                        >
                          <option value="">
                            {lang === 'vi'
                              ? '+ Lấy từ công thức Tính giá thành...'
                              : '+ Import from Costing Formulas...'}
                          </option>
                          {costingSheets.length > 0 && (
                            <optgroup label={lang === 'vi' ? 'Bảng tính đã lưu' : 'Saved Costing Sheets'}>
                              {costingSheets.map((s) => (
                                <option key={s.id} value={`sheet:${s.id}`}>
                                  {s.title} · {formatVnd(s.suggestedPreTaxPriceVnd, lang)}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {externalFormulaItems.length > 0 && (
                            <optgroup label={lang === 'vi' ? 'Công thức Bảng 2 (Hàng xá NCC ngoài)' : 'Sheet 2 Formulas (External Bulk)'}>
                              {externalFormulaItems.map((ext) => (
                                <option key={ext.key} value={`ext:${ext.key}`}>
                                  {ext.productName} · {formatVnd(ext.sellNoVatVndKg, lang)}/kg (${ext.sellExportUsdKg})
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {inHouseFormulaItems.length > 0 && (
                            <optgroup label={lang === 'vi' ? 'Công thức Bảng 3 (Tự chế biến & Đóng gói)' : 'Sheet 3 Formulas (In-House Pack)'}>
                              {inHouseFormulaItems.map((inh) => (
                                <option key={inh.id} value={`inhouse:${inh.id}`}>
                                  {inh.code} · {inh.productName} · {formatVnd(inh.sellPerKgVnd, lang)}/kg
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      )}
                    {items.length < 30 && (
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) => [
                            ...prev,
                            { productId: '', productName: '', packagingSpec: '', quantityKg: 50, unitSellPrice: 0, unitCostPrice: 0 },
                          ])
                        }
                        className="text-xs font-semibold text-[#315C32] hover:underline cursor-pointer"
                      >
                        + {lang === 'vi' ? 'Thêm dòng' : 'Add Item'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {items.map((it, idx) => {
                    const linkedPrice = it.productId ? internalPrices[it.productId] : undefined;
                    const lineRevenue = (Number(it.quantityKg) || 0) * (Number(it.unitSellPrice) || 0);
                    const lineMarginPct =
                      it.unitSellPrice > 0
                        ? ((it.unitSellPrice - it.unitCostPrice) / it.unitSellPrice) * 100
                        : 0;
                    const belowCost = it.unitSellPrice > 0 && it.unitSellPrice < it.unitCostPrice;
                    const matchingPreset = PACKAGING_SPEC_PRESETS.find(
                      (p) => p[lang] === it.packagingSpec || p.vi === it.packagingSpec || p.en === it.packagingSpec,
                    );
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-lg bg-[#FAFBF9] border border-[#E2E6DF] space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start">
                          <div className="sm:col-span-4 space-y-1">
                            <label className="block text-[11px] font-semibold text-[#5A6B5C]">
                              {lang === 'vi' ? 'Sản phẩm (Chọn hoặc nhập tay)' : 'Product (Pick or Type)'}
                            </label>
                            {products.length > 0 && (
                              <select
                                value={it.productId}
                                onChange={(e) => handleSelectItemProduct(idx, e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs border border-[#E2E6DF] rounded-md bg-white"
                              >
                                <option value="">
                                  {lang === 'vi' ? '-- Nhập tên thủ công bên dưới --' : '-- Type manually below --'}
                                </option>
                                {products.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                            )}
                            <input
                              type="text"
                              required
                              maxLength={160}
                              value={it.productName}
                              onChange={(e) => updateItem(idx, { productName: e.target.value })}
                              placeholder={lang === 'vi' ? 'Nhập tên sản phẩm...' : 'Enter product name...'}
                              className="w-full px-2.5 py-1.5 text-xs border border-[#E2E6DF] rounded-md bg-white focus:outline-none focus:border-[#315C32]"
                            />
                          </div>

                          <div className="sm:col-span-3 space-y-1">
                            <label className="block text-[11px] font-semibold text-[#5A6B5C]">
                              {lang === 'vi' ? 'Đóng gói (g / kg / Hàng xá)' : 'Packaging (g / kg / Bulk)'}
                            </label>
                            <select
                              value={matchingPreset ? matchingPreset[lang] : '__custom__'}
                              onChange={(e) => {
                                if (e.target.value !== '__custom__') {
                                  updateItem(idx, { packagingSpec: e.target.value });
                                }
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-[#E2E6DF] rounded-md bg-white"
                            >
                              <option value="__custom__">
                                {lang === 'vi' ? '-- Tự nhập quy cách --' : '-- Custom spec --'}
                              </option>
                              {PACKAGING_SPEC_PRESETS.map((preset) => (
                                <option key={preset.vi} value={preset[lang]}>
                                  {preset[lang]}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              maxLength={120}
                              value={it.packagingSpec || ''}
                              onChange={(e) => updateItem(idx, { packagingSpec: e.target.value })}
                              placeholder={
                                lang === 'vi'
                                  ? 'VD: Túi 250g, Hàng xá 10kg...'
                                  : 'e.g. 250g pouch, 10kg bulk...'
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-[#E2E6DF] rounded-md bg-white focus:outline-none focus:border-[#315C32]"
                            />
                          </div>

                          <div className="sm:col-span-1">
                            <label className="block text-[11px] font-semibold text-[#5A6B5C] mb-1">SL (kg)</label>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={it.quantityKg}
                              onChange={(e) => updateItem(idx, { quantityKg: Number(e.target.value) })}
                              className="w-full px-2 py-1.5 text-xs border border-[#E2E6DF] rounded-md bg-white font-mono-num"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-semibold text-[#5A6B5C] mb-1">
                              {lang === 'vi' ? `Giá bán (${currency})` : `Sell (${currency})`}
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={it.unitSellPrice}
                              onChange={(e) => updateItem(idx, { unitSellPrice: Number(e.target.value) })}
                              className="w-full px-2 py-1.5 text-xs border border-[#E2E6DF] rounded-md bg-white font-mono-num"
                            />
                          </div>
                          <div className="sm:col-span-2 flex items-start gap-1.5">
                            <div className="flex-1">
                              <label className="block text-[11px] font-semibold text-[#5A6B5C] mb-1">
                                {lang === 'vi' ? `Giá vốn (${currency})` : `Cost (${currency})`}
                              </label>
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={it.unitCostPrice}
                                onChange={(e) => updateItem(idx, { unitCostPrice: Number(e.target.value) })}
                                className="w-full px-2 py-1.5 text-xs border border-[#E2E6DF] rounded-md bg-white font-mono-num"
                              />
                            </div>
                            {items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                                className="mt-5 p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                          {linkedPrice ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[#5A6B5C] font-medium">
                                {lang === 'vi' ? 'Bảng giá nội bộ:' : 'Price Tiers:'}
                              </span>
                              <button
                                type="button"
                                onClick={() => applyPriceTier(idx, it.productId, 'tier1')}
                                className="px-2 py-0.5 rounded bg-white border border-[#E2E6DF] hover:border-[#315C32] text-[#172318] font-mono-num cursor-pointer"
                              >
                                {lang === 'vi' ? 'Sỉ C1' : 'T1'}: {formatVnd(linkedPrice.wholesaleTier1Vnd, lang)}
                              </button>
                              <button
                                type="button"
                                onClick={() => applyPriceTier(idx, it.productId, 'tier2')}
                                className="px-2 py-0.5 rounded bg-white border border-[#E2E6DF] hover:border-[#315C32] text-[#172318] font-mono-num cursor-pointer"
                              >
                                {lang === 'vi' ? 'Đại lý' : 'T2'}: {formatVnd(linkedPrice.wholesaleTier2Vnd, lang)}
                              </button>
                              <button
                                type="button"
                                onClick={() => applyPriceTier(idx, it.productId, 'export_fob')}
                                className="px-2 py-0.5 rounded bg-white border border-[#E2E6DF] hover:border-[#315C32] text-[#315C32] font-mono-num cursor-pointer"
                              >
                                FOB: {formatUsd(linkedPrice.exportFobUsd)}
                              </button>
                              {linkedPrice.retailSuggestedVnd > 0 && (
                                <button
                                  type="button"
                                  onClick={() => applyPriceTier(idx, it.productId, 'retail')}
                                  className="px-2 py-0.5 rounded bg-white border border-[#E2E6DF] hover:border-[#315C32] text-[#5A6B5C] font-mono-num cursor-pointer"
                                >
                                  {lang === 'vi' ? 'Bán lẻ' : 'MSRP'}: {formatVnd(linkedPrice.retailSuggestedVnd, lang)}
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[#5A6B5C]">
                              {lang === 'vi'
                                ? 'Đơn giá có thể lấy trực tiếp từ Tính giá thành hoặc tự nhập.'
                                : 'Enter unit prices manually or import from Costing.'}
                            </span>
                          )}

                          <div className="flex items-center gap-3 font-mono-num ml-auto">
                            <span className="text-[#5A6B5C]">
                              {lang === 'vi' ? 'Thành tiền:' : 'Line:'}{' '}
                              <strong className="text-[#172318]">{fmtMoney(lineRevenue, currency)}</strong>
                            </span>
                            <span
                              className={`font-semibold ${
                                belowCost ? 'text-red-700' : 'text-[#315C32]'
                              }`}
                            >
                              {belowCost
                                ? lang === 'vi'
                                  ? `Lỗ (${formatNumber(lineMarginPct, 1)}%)`
                                  : `Below Cost (${formatNumber(lineMarginPct, 1)}%)`
                                : `${lang === 'vi' ? 'Biên LN' : 'Margin'}: ${formatNumber(lineMarginPct, 1)}%`}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? `Chiết khấu (${currency})` : `Discount (${currency})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? `Phí vận chuyển (${currency})` : `Shipping Fee (${currency})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={shippingFee}
                    onChange={(e) => setShippingFee(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#EEF6E2] border border-[#8DBF45]/50 grid grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-[#5A6B5C]">{lang === 'vi' ? 'Tổng doanh thu' : 'Total Revenue'}</div>
                  <div className="font-mono-num font-bold text-sm text-[#172318]">
                    {fmtMoney(totals.totalRevenue, currency)}
                  </div>
                </div>
                <div>
                  <div className="text-[#5A6B5C]">{lang === 'vi' ? 'Tổng giá vốn' : 'Total Cost'}</div>
                  <div className="font-mono-num font-bold text-sm text-[#172318]">
                    {fmtMoney(totals.totalCost, currency)}
                  </div>
                </div>
                <div>
                  <div className="text-[#315C32] font-semibold">{lang === 'vi' ? 'Lợi nhuận ƯT' : 'Est. Profit'}</div>
                  <div className="font-mono-num font-bold text-sm text-[#315C32]">
                    {fmtMoney(totals.estimatedProfit, currency)}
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

      {/* Printable Quotation Preview */}
      {previewQuote && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-3xl w-full p-8 space-y-6">
            <div className="no-print flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <span className="text-xs font-semibold text-[#5A6B5C]">
                {lang === 'vi' ? 'Xem trước Phiếu Báo Giá' : 'Quotation Print Preview'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t.exportPrint}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewQuote(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C] cursor-pointer"
                >
                  {t.close}
                </button>
              </div>
            </div>

            <div className="flex justify-between items-start border-b border-[#E2E6DF] pb-6">
              <div className="flex items-start gap-3">
                <img
                  src={COMPANY_LOGO_URL}
                  alt="Logo Công ty TNHH Lê Trung Thiên"
                  className="w-12 h-12 rounded-full object-cover bg-white shrink-0"
                />
                <div>
                  <h2 className="font-display text-xl font-bold text-[#315C32]">
                    {companyProfile?.companyName || t.companyFull}
                  </h2>
                  <div className="text-xs text-[#5A6B5C] mt-1 space-y-0.5">
                    <div>{companyProfile?.address || 'KCN Mỹ Tho, Tiền Giang, Việt Nam'}</div>
                    <div>
                      {companyProfile?.phone} · {companyProfile?.email}
                    </div>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-lg font-bold text-[#172318]">
                  {lang === 'vi' ? 'PHIẾU BÁO GIÁ' : 'SALES QUOTATION'}
                </div>
                <div className="text-xs font-mono-num text-[#5A6B5C] mt-1">
                  #{previewQuote.quoteNumber} · {previewQuote.quoteDate}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-[#5A6B5C]">{lang === 'vi' ? 'Kính gửi:' : 'Customer:'}</div>
                <div className="font-semibold text-sm text-[#172318]">{previewQuote.customerName}</div>
                <div className="text-[#5A6B5C]">{previewQuote.contactInfo}</div>
              </div>
              <div className="text-right">
                <div className="text-[#5A6B5C]">{lang === 'vi' ? 'Hiệu lực báo giá đến:' : 'Valid until:'}</div>
                <div className="font-mono-num font-semibold text-[#172318]">{previewQuote.validUntil || '—'}</div>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F7F8F5] border-y border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">{lang === 'vi' ? 'Sản phẩm' : 'Product'}</th>
                  <th className="py-2.5 px-3">{lang === 'vi' ? 'Quy cách đóng gói' : 'Packaging'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Số lượng (kg)' : 'Qty (kg)'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Đơn giá' : 'Unit Price'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Thành tiền' : 'Amount'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6DF]">
                {previewQuote.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 px-3 font-mono-num text-xs text-[#5A6B5C]">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-medium text-[#172318]">{it.productName}</td>
                    <td className="py-2.5 px-3 text-xs text-[#5A6B5C]">{it.packagingSpec || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{formatNumber(it.quantityKg)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">
                      {fmtMoney(it.unitSellPrice, previewQuote.currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold">
                      {fmtMoney(it.quantityKg * it.unitSellPrice, previewQuote.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end">
              <div className="w-64 space-y-1.5 text-xs">
                {previewQuote.discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#5A6B5C]">{lang === 'vi' ? 'Chiết khấu:' : 'Discount:'}</span>
                    <span className="font-mono-num">-{fmtMoney(previewQuote.discountAmount, previewQuote.currency)}</span>
                  </div>
                )}
                {previewQuote.shippingFee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#5A6B5C]">{lang === 'vi' ? 'Vận chuyển:' : 'Shipping:'}</span>
                    <span className="font-mono-num">{fmtMoney(previewQuote.shippingFee, previewQuote.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-[#E2E6DF] text-sm font-bold text-[#315C32]">
                  <span>{lang === 'vi' ? 'TỔNG CỘNG:' : 'TOTAL:'}</span>
                  <span className="font-mono-num">{fmtMoney(previewQuote.totalRevenue, previewQuote.currency)}</span>
                </div>
              </div>
            </div>

            {previewQuote.notes && (
              <div className="p-3 rounded-lg bg-[#FAFBF9] border border-[#E2E6DF] text-xs text-[#5A6B5C]">
                <span className="font-semibold text-[#172318]">{t.notes}: </span>
                {previewQuote.notes}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
