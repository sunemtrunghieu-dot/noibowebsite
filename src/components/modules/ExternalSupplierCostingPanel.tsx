import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Download,
  RotateCcw,
  Trash2,
  Save,
  ArrowRight,
  Search,
  Info,
  SlidersHorizontal,
  Table2,
  Calculator,
  Send,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatVnd } from '../../i18n';
import type { CostingSheet } from '../../types';
import type { SalesQuoteDraftInput } from './SalesModule';

export type DeliveryTerm = 'EXW' | 'FOB';

export interface ExternalSupplierRow {
  id: number;
  market: string;
  product: string;
  supplier: string;
  description: string;
  date: string;
  quantity: number;
  purchasePrice: number;
  delivery?: DeliveryTerm;
  marginPercent?: number;
}

export interface ExternalQuoteRow {
  market: string;
  product: string;
  quantity: number;
  purchasePrice: number;
  purchasePriceVat: number;
  delivery: DeliveryTerm;
  sellingPriceVnd?: number;
  sellingPriceUsd?: number;
  marginPercent?: number;
}

export interface ShippingByValuePoint {
  value: number;
  percent: number;
}

export interface ShippingByWeightPoint {
  kg: number;
  vndPerKg: number;
}

export interface ExternalCostingParams {
  vat: number;
  refundableVat: number;
  exchangeRate: number;
  handlingPercent: number;
  deliveryTerm: DeliveryTerm;
  fobCostMillion: number;
  interestPercentMonth: number;
  interestMonths: number;
  marginPercent: number;
  shippingByValue: ShippingByValuePoint[];
  shippingByWeight: ShippingByWeightPoint[];
}

export interface RegressionResult {
  b: number;
  c: number;
}

export interface ExternalCostingResult {
  buyCapital: number;
  buyWithVat: number;
  capitalWithVat: number;
  shippingPercent: number;
  costAfterShipping: number;
  handlingCost: number;
  directCost: number;
  fobCost: number;
  costByDelivery: number;
  financeCost: number;
  costIncludingFinance: number;
  marginValue: number;
  saleValue: number;
  saleUsdValue: number;
  saleVndKg: number;
  saleUsdKg: number;
  saleNoVatVndKg: number;
  saleNoVatUsdKg: number;
  inputVatRefund: number;
  profitBeforeVat: number;
  domesticSaleWithVat: number;
  orderValueMillion: number;
  entrustedCapital: number;
  entrustedRevenue: number;
  entrustedProfit: number;
  entrustedMargin: number;
  importExportCapitalVat: number;
  importExportRevenue: number;
  refundableVatValue: number;
  importExportProfitAfterRefund: number;
  importExportMarginAfterRefund: number;
  domesticCapitalVat: number;
  domesticRevenueVat: number;
  domesticVatPayable: number;
  domesticProfitAfterVat: number;
  domesticMarginAfterVat: number;
  vatPayableEstimate: number;
}

const STORAGE_KEY = 'ltt_external_supplier_workbook_v1';

const INITIAL_SUPPLIERS: ExternalSupplierRow[] = [
  { id: 9, market: 'Busan', product: 'Dried mango', supplier: 'CLAG', description: 'Loại A 7/3', date: '20260911', quantity: 15000, purchasePrice: 88000 },
  { id: 10, market: '', product: 'Dried mango', supplier: 'CLAG', description: 'Loại 3', date: '', quantity: 10000, purchasePrice: 87000 },
  { id: 11, market: '', product: 'Dried mango', supplier: 'CLAG', description: 'Loại 3 (rểu)', date: '', quantity: 10000, purchasePrice: 75000 },
  { id: 12, market: '', product: 'Dried mango, NO SUGAR', supplier: 'CLAG', description: 'Xoài không đường', date: '', quantity: 10000, purchasePrice: 140000 },
  { id: 14, market: '', product: 'Dried mango', supplier: 'ATHG', description: 'Loại A 7/3', date: '', quantity: 10000, purchasePrice: 105000 },
  { id: 15, market: 'Turkey', product: 'Dried passion fruit', supplier: 'ATHG', description: '', date: '20260817', quantity: 10000, purchasePrice: 130000 },
  { id: 17, market: '', product: 'Dried mango', supplier: 'MTAG', description: 'loại A sáng màu', date: '', quantity: 10000, purchasePrice: 96000 },
  { id: 18, market: '', product: 'Dried mango', supplier: 'MTAG', description: 'loại A sáng màu', date: '', quantity: 10000, purchasePrice: 96000 },
  { id: 19, market: '', product: 'Dried mango', supplier: '', description: '', date: '', quantity: 0, purchasePrice: 0 },
  { id: 20, market: '', product: 'Dried mango', supplier: 'AraDT', description: 'Loại A 7/3', date: '', quantity: 10000, purchasePrice: 85000 },
  { id: 21, market: '', product: 'Dried mango', supplier: 'Goodfarm', description: 'Miếng vừa', date: '20260704', quantity: 10000, purchasePrice: 95000 },
  { id: 22, market: '', product: 'Dried mango', supplier: '', description: '', date: '', quantity: 0, purchasePrice: 0 },
  { id: 23, market: '', product: 'Dried guava (pink)', supplier: 'Vietin', description: 'Hồng', date: '', quantity: 10000, purchasePrice: 165000 },
  { id: 24, market: '', product: 'Dried banana', supplier: 'Vietin', description: '', date: '', quantity: 10000, purchasePrice: 90000 },
  { id: 25, market: 'Maxidi', product: 'Dried banana Premium', supplier: 'Berry Land', description: 'Laba variety, Loại 1, L>= 7cm là 9k/kg chưa Vat và chưa vận chuyển', date: '', quantity: 500, purchasePrice: 90000 },
  { id: 26, market: '', product: 'Dried banana', supplier: 'Berry Land', description: 'Laba variety, Loại 2, L 4cm-7cm là 65k/kg ạ', date: '', quantity: 10000, purchasePrice: 65000 },
  { id: 27, market: '', product: 'Dried banana', supplier: 'ĐNai', description: 'Chuối bom', date: '', quantity: 10000, purchasePrice: 53000 },
  { id: 28, market: '', product: 'Dried banana', supplier: 'ĐLạt', description: 'Chuối laba', date: '', quantity: 10000, purchasePrice: 165000 },
  { id: 32, market: 'maxidi', product: 'Dried dragon fruit, white', supplier: 'BT - white type', description: '', date: '', quantity: 375, purchasePrice: 175000 },
  { id: 33, market: 'maxidi', product: 'Dried dragon fruit, red', supplier: 'BT - Red type', description: '', date: '', quantity: 375, purchasePrice: 190000 },
];

const INITIAL_QUOTES: ExternalQuoteRow[] = [
  { market: 'Busan', product: 'Dried mango', quantity: 15000, purchasePrice: 88000, purchasePriceVat: 95040, delivery: 'EXW', sellingPriceVnd: 106504.13729674087, sellingPriceUsd: 4.096312972951572 },
  { market: 'Turkey', product: 'Dried passion fruit', quantity: 10000, purchasePrice: 130000, purchasePriceVat: 140400, delivery: 'EXW', sellingPriceVnd: 157347.84790190152, sellingPriceUsd: 6.051840303919289 },
  { market: 'Maxidi', product: 'Dried banana Premium', quantity: 500, purchasePrice: 90000, purchasePriceVat: 97200, delivery: 'EXW', sellingPriceVnd: 111844.94170266879, sellingPriceUsd: 4.301728527025722 },
  { market: 'maxidi', product: 'Dried dragon fruit, white', quantity: 375, purchasePrice: 175000, purchasePriceVat: 189000, delivery: 'EXW', sellingPriceVnd: 216581.86237190504, sellingPriceUsd: 8.330071629688655 },
  { market: 'maxidi', product: 'Dried dragon fruit, red', quantity: 375, purchasePrice: 190000, purchasePriceVat: 205200, delivery: 'EXW', sellingPriceVnd: 234946.17111126267, sellingPriceUsd: 9.036391196587026 },
  { market: 'maxidi', product: 'Dried soursop', quantity: 10000, purchasePrice: 230000, purchasePriceVat: 248400, delivery: 'EXW', sellingPriceVnd: 271021.4712902723, sellingPriceUsd: 10.423902741933551 },
  { market: 'maxidi', product: 'Dried Aloe Vera', quantity: 10000, purchasePrice: 270000, purchasePriceVat: 291600, delivery: 'EXW', sellingPriceVnd: 317934.37823200825, sellingPriceUsd: 12.228245316615702 },
  { market: 'maxidi', product: 'Artiso flower soft dried', quantity: 375, purchasePrice: 120000, purchasePriceVat: 129600, delivery: 'EXW', sellingPriceVnd: 149126.58893689173, sellingPriceUsd: 5.735638036034297 },
  { market: 'LTT', product: 'Hạt điều phủ chocolate Chiên', quantity: 200, purchasePrice: 155000, purchasePriceVat: 167400, delivery: 'EXW', sellingPriceVnd: 184267.3608422084, sellingPriceUsd: 7.087206186238785 },
];

const INITIAL_PARAMS: ExternalCostingParams = {
  vat: 8,
  refundableVat: 6,
  exchangeRate: 26000,
  handlingPercent: 2.5,
  deliveryTerm: 'EXW',
  fobCostMillion: 35,
  interestPercentMonth: 2,
  interestMonths: 1,
  marginPercent: 5,
  shippingByValue: [
    { value: 10, percent: 7 },
    { value: 50, percent: 5 },
    { value: 100, percent: 4 },
    { value: 250, percent: 3.25 },
    { value: 500, percent: 2.6 },
    { value: 1000, percent: 2.25 },
    { value: 1500, percent: 2 },
    { value: 2000, percent: 2 },
  ],
  shippingByWeight: [
    { kg: 100, vndPerKg: 4000 },
    { kg: 250, vndPerKg: 3100 },
    { kg: 500, vndPerKg: 2800 },
    { kg: 1000, vndPerKg: 2550 },
    { kg: 3000, vndPerKg: 2250 },
    { kg: 7000, vndPerKg: 1950 },
    { kg: 10000, vndPerKg: 1800 },
    { kg: 15000, vndPerKg: 1730 },
  ],
};

function powerRegression<T extends object>(
  points: T[],
  xKey: keyof T,
  yKey: keyof T,
): RegressionResult {
  const valid = points.filter((v) => Number(v[xKey]) > 0 && Number(v[yKey]) > 0);
  if (valid.length < 2) return { b: 0, c: 0 };
  const xs = valid.map((v) => Math.log(Number(v[xKey])));
  const ys = valid.map((v) => Math.log(Number(v[yKey])));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const denom = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  if (denom === 0) return { b: 0, c: 0 };
  const b = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / denom;
  return { b, c: Math.exp(my - b * mx) };
}

const safe = (n: unknown): number => (Number.isFinite(Number(n)) ? Number(n) : 0);
const million = (n: unknown): number => safe(n) / 1_000_000;
const money = (n: unknown): string =>
  Number.isFinite(Number(n))
    ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(Number(n))
    : '—';
const pct = (n: unknown): string =>
  Number.isFinite(Number(n)) ? `${Number(n).toFixed(2)}%` : '—';

function calculate(
  item: { quantity: number; purchasePrice: number; delivery?: DeliveryTerm; marginPercent?: number },
  p: ExternalCostingParams,
  regression: RegressionResult,
): ExternalCostingResult {
  const qty = safe(item.quantity);
  const buy = safe(item.purchasePrice);
  const buyCapital = million(qty * buy);
  const buyWithVat = buy * (1 + safe(p.vat) / 100);
  const capitalWithVat = buyCapital * (1 + safe(p.vat) / 100);
  const shippingPercent =
    capitalWithVat > 0 ? regression.c * Math.pow(capitalWithVat, regression.b) : 0;
  const costAfterShipping = capitalWithVat + (capitalWithVat * shippingPercent) / 100;
  const handlingCost = (costAfterShipping * safe(p.handlingPercent)) / 100;
  const directCost = costAfterShipping + handlingCost;
  const selectedDelivery = item.delivery || p.deliveryTerm;
  const fobCost = selectedDelivery === 'FOB' ? safe(p.fobCostMillion) : 0;
  const costByDelivery = directCost + fobCost;
  const financeCost =
    ((costByDelivery * safe(p.interestPercentMonth)) / 100) * safe(p.interestMonths);
  const costIncludingFinance = costByDelivery + financeCost;
  const marginValue =
    (costIncludingFinance * safe(item.marginPercent ?? p.marginPercent)) / 100;
  const saleValue = costIncludingFinance + marginValue;
  const exRate = Math.max(1, safe(p.exchangeRate));
  const saleUsdValue = (saleValue * 1_000_000) / exRate;
  const saleVndKg = qty > 0 ? (saleValue * 1_000_000) / qty : 0;
  const saleUsdKg = qty > 0 ? saleUsdValue / qty : 0;
  const saleNoVatVndKg = saleVndKg * (1 - safe(p.vat) / 100);
  const saleNoVatUsdKg = saleUsdKg * (1 - safe(p.vat) / 100);
  const inputVatRefund = million(qty * buy * (safe(p.refundableVat) / 100));
  const profitBeforeVat = saleValue - buyCapital;
  const domesticSaleWithVat = saleVndKg * (1 + safe(p.vat) / 100);
  const orderValueMillion = (qty * domesticSaleWithVat) / 1_000_000;

  const entrustedCapital = buyCapital;
  const entrustedRevenue = million(qty * saleVndKg);
  const entrustedProfit = entrustedRevenue - entrustedCapital;
  const entrustedMargin = entrustedRevenue ? (entrustedProfit / entrustedRevenue) * 100 : 0;

  const importExportCapitalVat = million(qty * buyWithVat);
  const importExportRevenue = million(qty * saleVndKg);
  const refundableVatValue = million(qty * buyWithVat * (safe(p.refundableVat) / 100));
  const importExportProfitAfterRefund =
    refundableVatValue + importExportRevenue - importExportCapitalVat;
  const importExportTotalInflow = refundableVatValue + importExportRevenue;
  const importExportMarginAfterRefund = importExportTotalInflow
    ? (importExportProfitAfterRefund / importExportTotalInflow) * 100
    : 0;

  const domesticCapitalVat = importExportCapitalVat;
  const domesticRevenueVat = million(qty * domesticSaleWithVat);
  const domesticVatPayable = million(
    qty * (domesticSaleWithVat - saleVndKg - (buyWithVat - buy)),
  );
  const domesticProfitAfterVat =
    domesticRevenueVat - domesticVatPayable - domesticCapitalVat;
  const domesticMarginAfterVat = domesticRevenueVat
    ? (domesticProfitAfterVat / domesticRevenueVat) * 100
    : 0;

  return {
    buyCapital,
    buyWithVat,
    capitalWithVat,
    shippingPercent,
    costAfterShipping,
    handlingCost,
    directCost,
    fobCost,
    costByDelivery,
    financeCost,
    costIncludingFinance,
    marginValue,
    saleValue,
    saleUsdValue,
    saleVndKg,
    saleUsdKg,
    saleNoVatVndKg,
    saleNoVatUsdKg,
    inputVatRefund,
    profitBeforeVat,
    domesticSaleWithVat,
    orderValueMillion,
    entrustedCapital,
    entrustedRevenue,
    entrustedProfit,
    entrustedMargin,
    importExportCapitalVat,
    importExportRevenue,
    refundableVatValue,
    importExportProfitAfterRefund,
    importExportMarginAfterRefund,
    domesticCapitalVat,
    domesticRevenueVat,
    domesticVatPayable,
    domesticProfitAfterVat,
    domesticMarginAfterVat,
    vatPayableEstimate: domesticVatPayable,
  };
}

function downloadCsv(filename: string, rows: Array<Array<string | number | undefined>>) {
  const csv = rows
    .map((row) =>
      row.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(','),
    )
    .join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface ExternalSupplierSavePayload {
  title: string;
  externalSupplierName: string;
  externalPurchasePriceVnd: number;
  externalInboundFeeVnd: number;
  wastePercent: number;
  vatPercent: number;
  targetMarginPercent: number;
  totalProductionCostVnd: number;
  suggestedPreTaxPriceVnd: number;
  suggestedVatPriceVnd: number;
  notes: string;
}

interface ExternalSupplierCostingPanelProps {
  onSaveRowToFirestore?: (payload: ExternalSupplierSavePayload) => Promise<void>;
  savedExternalSheets: CostingSheet[];
  onDeleteSavedSheet: (id: string) => Promise<void>;
  onSendToSales?: (draft: SalesQuoteDraftInput) => void;
}

interface StoredWorkbookState {
  params: ExternalCostingParams;
  suppliers: ExternalSupplierRow[];
  quotes: ExternalQuoteRow[];
}

function loadInitialWorkbook(): StoredWorkbookState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredWorkbookState>;
      if (
        parsed &&
        parsed.params &&
        Array.isArray(parsed.suppliers) &&
        Array.isArray(parsed.quotes)
      ) {
        return {
          params: {
            ...INITIAL_PARAMS,
            ...parsed.params,
            shippingByValue:
              Array.isArray(parsed.params.shippingByValue) && parsed.params.shippingByValue.length > 0
                ? parsed.params.shippingByValue
                : INITIAL_PARAMS.shippingByValue,
            shippingByWeight:
              Array.isArray(parsed.params.shippingByWeight) && parsed.params.shippingByWeight.length > 0
                ? parsed.params.shippingByWeight
                : INITIAL_PARAMS.shippingByWeight,
          },
          suppliers: parsed.suppliers,
          quotes: parsed.quotes,
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return {
    params: INITIAL_PARAMS,
    suppliers: INITIAL_SUPPLIERS,
    quotes: INITIAL_QUOTES,
  };
}

export const ExternalSupplierCostingPanel: React.FC<ExternalSupplierCostingPanelProps> = ({
  onSaveRowToFirestore,
  savedExternalSheets,
  onDeleteSavedSheet,
  onSendToSales,
}) => {
  const { lang } = useApp();
  const initialState = useMemo(() => loadInitialWorkbook(), []);

  const [params, setParams] = useState<ExternalCostingParams>(initialState.params);
  const [suppliers, setSuppliers] = useState<ExternalSupplierRow[]>(initialState.suppliers);
  const [quotes, setQuotes] = useState<ExternalQuoteRow[]>(initialState.quotes);
  const [tab, setTab] = useState<'supplier' | 'quote' | 'settings'>('supplier');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDetailIdx, setSelectedDetailIdx] = useState(0);
  const [savingRowKey, setSavingRowKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const payload: StoredWorkbookState = { params, suppliers, quotes };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [params, suppliers, quotes]);

  const regression = useMemo(
    () => powerRegression(params.shippingByValue, 'value', 'percent'),
    [params.shippingByValue],
  );
  const weightRegression = useMemo(
    () => powerRegression(params.shippingByWeight, 'kg', 'vndPerKg'),
    [params.shippingByWeight],
  );

  const setParam = <K extends keyof ExternalCostingParams>(
    key: K,
    value: ExternalCostingParams[K],
  ) => {
    setParams((old) => ({ ...old, [key]: value }));
  };

  const updateSupplier = <K extends keyof ExternalSupplierRow>(
    id: number,
    key: K,
    value: ExternalSupplierRow[K],
  ) => {
    setSuppliers((old) => old.map((x) => (x.id === id ? { ...x, [key]: value } : x)));
  };

  const updateQuote = <K extends keyof ExternalQuoteRow>(
    index: number,
    key: K,
    value: ExternalQuoteRow[K],
  ) => {
    setQuotes((old) => old.map((x, i) => (i === index ? { ...x, [key]: value } : x)));
  };

  const computedSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suppliers
      .filter((x) => x.product || x.supplier || x.market || x.description)
      .filter((x) => {
        if (!q) return true;
        return (
          x.product.toLowerCase().includes(q) ||
          x.supplier.toLowerCase().includes(q) ||
          x.market.toLowerCase().includes(q) ||
          x.description.toLowerCase().includes(q)
        );
      })
      .map((x) => ({
        ...x,
        result: calculate(x, params, regression),
      }));
  }, [suppliers, params, regression, searchQuery]);

  const computedQuotes = useMemo(
    () =>
      quotes.map((q) => ({
        ...q,
        result: calculate(
          {
            quantity: q.quantity,
            purchasePrice: q.purchasePrice,
            delivery: q.delivery,
            marginPercent: q.marginPercent ?? params.marginPercent,
          },
          params,
          regression,
        ),
      })),
    [quotes, params, regression],
  );

  const safeDetailIdx =
    computedQuotes.length > 0 ? Math.min(selectedDetailIdx, computedQuotes.length - 1) : 0;
  const selectedDetailQuote = computedQuotes[safeDetailIdx];

  const totalQty = useMemo(() => quotes.reduce((s, x) => s + safe(x.quantity), 0), [quotes]);
  const totalUsd = useMemo(
    () => computedQuotes.reduce((s, x) => s + x.result.saleUsdValue, 0),
    [computedQuotes],
  );
  const totalMarginMillion = useMemo(
    () => computedQuotes.reduce((s, x) => s + x.result.marginValue, 0),
    [computedQuotes],
  );
  const totalMarginUsd = useMemo(
    () => (totalMarginMillion * 1_000_000) / Math.max(1, safe(params.exchangeRate)),
    [totalMarginMillion, params.exchangeRate],
  );
  const hasCustomQuoteMargins = useMemo(
    () => quotes.some((q) => q.marginPercent !== undefined && q.marginPercent !== params.marginPercent),
    [quotes, params.marginPercent],
  );

  const handleResetDefaults = () => {
    setParams(INITIAL_PARAMS);
    setSuppliers(INITIAL_SUPPLIERS);
    setQuotes(INITIAL_QUOTES);
    setSelectedDetailIdx(0);
    setStatusMessage(
      lang === 'vi'
        ? 'Đã khôi phục toàn bộ bảng tính về số liệu Excel gốc.'
        : 'Workbook restored to original Excel defaults.',
    );
  };

  const handlePushSupplierToQuote = (row: (typeof computedSuppliers)[number]) => {
    const newQuote: ExternalQuoteRow = {
      market: row.market || 'LTT',
      product: row.product || (lang === 'vi' ? 'Sản phẩm mới' : 'New Product'),
      quantity: row.quantity,
      purchasePrice: row.purchasePrice,
      purchasePriceVat: row.purchasePrice * (1 + params.vat / 100),
      delivery: row.delivery || params.deliveryTerm,
      sellingPriceVnd: row.result.saleNoVatVndKg,
      sellingPriceUsd: row.result.saleNoVatUsdKg,
      marginPercent: row.marginPercent,
    };
    setQuotes((old) => [...old, newQuote]);
    setTab('quote');
    setSelectedDetailIdx(quotes.length);
    setStatusMessage(
      lang === 'vi'
        ? `Đã chuyển "${newQuote.product}" sang tab Tính báo giá khách hàng.`
        : `Copied "${newQuote.product}" to Customer Quotation tab.`,
    );
  };

  const handleSaveRowToCostingSheets = async (
    rowKey: string,
    title: string,
    supplierName: string,
    quantity: number,
    purchasePrice: number,
    delivery: DeliveryTerm,
    res: ExternalCostingResult,
    rowMarginPercent?: number,
  ) => {
    if (!onSaveRowToFirestore) return;
    setSavingRowKey(rowKey);
    setStatusMessage(null);
    try {
      const qty = Math.max(1, safe(quantity));
      const landedPerKg =
        quantity > 0
          ? Math.round((res.costIncludingFinance * 1_000_000) / qty)
          : Math.round(purchasePrice * (1 + params.vat / 100));
      const inboundFeePerKg = Math.max(0, landedPerKg - Math.round(purchasePrice));
      const preTaxPrice = Math.round(res.saleNoVatVndKg || res.saleVndKg * (1 - params.vat / 100));
      const vatPrice = Math.round(res.domesticSaleWithVat || preTaxPrice * (1 + params.vat / 100));
      const effectiveMargin = rowMarginPercent ?? params.marginPercent;

      await onSaveRowToFirestore({
        title: title.trim() || (lang === 'vi' ? 'Hàng xá nhập NCC ngoài' : 'External Bulk Item'),
        externalSupplierName: supplierName.trim() || 'NCC',
        externalPurchasePriceVnd: Math.max(0, Math.round(purchasePrice)),
        externalInboundFeeVnd: inboundFeePerKg,
        wastePercent: Math.min(99, Math.max(0, Number(params.handlingPercent) || 0)),
        vatPercent: Math.min(50, Math.max(0, Number(params.vat) || 0)),
        targetMarginPercent: Math.min(99, Math.max(0, Number(effectiveMargin) || 0)),
        totalProductionCostVnd: Math.max(0, landedPerKg),
        suggestedPreTaxPriceVnd: Math.max(0, preTaxPrice),
        suggestedVatPriceVnd: Math.max(0, vatPrice),
        notes: `Excel NCC | SL: ${quantity} kg | ${delivery} | LN trước thuế: ${effectiveMargin}% | Chưa VAT: ${money(res.saleNoVatVndKg)} đ ($${res.saleNoVatUsdKg.toFixed(2)}) | XK: ${money(res.saleVndKg)} đ ($${res.saleUsdKg.toFixed(2)}) | Tỷ giá: ${params.exchangeRate}`,
      });
      setStatusMessage(
        lang === 'vi'
          ? `Đã lưu "${title}" vào danh sách Bảng tính đã lưu.`
          : `Saved "${title}" to Costing Sheets.`,
      );
    } finally {
      setSavingRowKey(null);
    }
  };

  const pushCalculatedRowToSales = (
    productTitle: string,
    partyName: string,
    quantity: number,
    delivery: DeliveryTerm,
    res: ExternalCostingResult,
    forceCurrency?: 'VND' | 'USD',
  ) => {
    if (!onSendToSales) return;
    const qty = Math.max(1, safe(quantity));
    const landedVndKg =
      qty > 0 ? Math.round((res.costIncludingFinance * 1_000_000) / qty) : 0;
    const exRate = Math.max(1, safe(params.exchangeRate));
    const useCurrency: 'VND' | 'USD' =
      forceCurrency || (delivery === 'FOB' ? 'USD' : 'VND');

    const unitSellPrice =
      useCurrency === 'USD'
        ? Number(res.saleUsdKg.toFixed(2))
        : Math.round(res.saleNoVatVndKg);
    const unitCostPrice =
      useCurrency === 'USD'
        ? Number((landedVndKg / exRate).toFixed(2))
        : landedVndKg;

    onSendToSales({
      customerName: partyName && partyName !== 'LTT' ? partyName : '',
      contactInfo: '',
      customerType: useCurrency === 'USD' ? 'export' : 'domestic_wholesale',
      currency: useCurrency,
      exchangeRate: exRate,
      notes: `${
        lang === 'vi' ? 'Từ tính giá NCC ngoài' : 'From External Costing'
      } (${delivery}) · ${productTitle} · Chưa VAT: ${money(res.saleNoVatVndKg)} đ/kg · XK: $${res.saleUsdKg.toFixed(2)}/kg`,
      items: [
        {
          productId: '',
          productName: productTitle,
          packagingSpec: lang === 'vi' ? 'Hàng xá · Thùng 10kg' : 'Bulk · 10kg carton',
          quantityKg: qty,
          unitSellPrice,
          unitCostPrice,
        },
      ],
    });
  };

  const pushAllQuotesToSales = (useCurrency: 'VND' | 'USD') => {
    if (!onSendToSales || computedQuotes.length === 0) return;
    const exRate = Math.max(1, safe(params.exchangeRate));
    const firstMarket = computedQuotes.find((q) => q.market && q.market !== 'LTT')?.market || '';
    onSendToSales({
      customerName: firstMarket,
      contactInfo: '',
      customerType: useCurrency === 'USD' ? 'export' : 'domestic_wholesale',
      currency: useCurrency,
      exchangeRate: exRate,
      notes: `${
        lang === 'vi' ? 'Nhập từ Bảng tính Excel Bảng 2' : 'Imported from External Supplier Workbook'
      } (${computedQuotes.length} ${lang === 'vi' ? 'mặt hàng' : 'items'})`,
      items: computedQuotes.slice(0, 30).map((q) => {
        const qty = Math.max(1, safe(q.quantity));
        const landedVndKg =
          qty > 0 ? Math.round((q.result.costIncludingFinance * 1_000_000) / qty) : 0;
        const unitSellPrice =
          useCurrency === 'USD'
            ? Number(q.result.saleUsdKg.toFixed(2))
            : Math.round(q.result.saleNoVatVndKg);
        const unitCostPrice =
          useCurrency === 'USD'
            ? Number((landedVndKg / exRate).toFixed(2))
            : landedVndKg;
        return {
          productId: '',
          productName: q.product || (lang === 'vi' ? 'Sản phẩm' : 'Product'),
          packagingSpec: lang === 'vi' ? 'Hàng xá · Thùng 10kg' : 'Bulk · 10kg carton',
          quantityKg: qty,
          unitSellPrice,
          unitCostPrice,
        };
      }),
    });
  };

  return (
    <div className="space-y-5">
      {/* Banner Header */}
      <div className="bg-[#315C32] text-white rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold">
            {lang === 'vi'
              ? 'Hệ thống tính giá nhập từ NCC khác → Giá bán hàng xá'
              : 'External Supplier Costing → Bulk Selling Price Workbook'}
          </h3>
          <p className="text-xs text-[#D7EAD0] mt-1">
            {lang === 'vi'
              ? 'Công cụ tính giá theo file Excel gốc (BẢNG 2) · Đơn vị: VND/kg · Triệu VND/đơn · USD/kg · Chỉnh sửa trực tiếp'
              : 'Based on Excel BẢNG 2 workbook · Units: VND/kg · Million VND/order · USD/kg · Live editable'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetDefaults}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer self-start md:self-auto shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Khôi phục số liệu Excel gốc' : 'Reset Excel Defaults'}</span>
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('supplier')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'supplier'
                ? 'bg-[#315C32] text-white'
                : 'bg-white border border-[#E2E6DF] text-[#172318] hover:border-[#315C32]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>
              {lang === 'vi' ? '1. Giá nhập từ nhà cung cấp' : '1. Supplier Purchase Prices'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('quote')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'quote'
                ? 'bg-[#315C32] text-white'
                : 'bg-white border border-[#E2E6DF] text-[#172318] hover:border-[#315C32]'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>
              {lang === 'vi' ? '2. Tính báo giá khách hàng' : '2. Customer Quotation'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'settings'
                ? 'bg-[#315C32] text-white'
                : 'bg-white border border-[#E2E6DF] text-[#172318] hover:border-[#315C32]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? '3. Thông số & biểu phí' : '3. Parameters & Fee Tiers'}</span>
          </button>
        </div>

        {statusMessage && (
          <div className="text-xs font-medium text-[#315C32] bg-[#EEF6E2] border border-[#8DBF45]/50 px-3 py-1.5 rounded-lg">
            {statusMessage}
          </div>
        )}
      </div>

      {/* TAB 1: SUPPLIER PRICING */}
      {tab === 'supplier' && (
        <section className="bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-base font-bold text-[#172318]">
                {lang === 'vi'
                  ? 'Bảng giá nhập từ nhà cung cấp'
                  : 'External Supplier Purchase Price Sheet'}
              </h4>
              <p className="text-xs text-[#5A6B5C] mt-0.5">
                {lang === 'vi'
                  ? 'Dữ liệu sản phẩm/NCC được nạp từ sheet “Bảng tính”. Sửa giá, số lượng hoặc thông tin NCC để tính lại ngay.'
                  : 'Supplier entries loaded from the Excel workbook. Edit quantity, purchase price, or delivery term to recalculate live.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5A6B5C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'vi' ? 'Tìm SP, NCC, thị trường...' : 'Search product, supplier...'}
                  className="pl-8 pr-3 py-1.5 text-xs border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32] w-48"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  setSuppliers((old) => [
                    ...old,
                    {
                      id: Date.now(),
                      market: '',
                      product: '',
                      supplier: '',
                      description: '',
                      date: '',
                      quantity: 0,
                      purchasePrice: 0,
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Thêm dòng NCC' : 'Add Supplier Row'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv('bang-gia-nha-cung-cap.csv', [
                    [
                      'Thị trường',
                      'Sản phẩm',
                      'NCC',
                      'Mô tả',
                      'Số lượng kg',
                      'Giá nhập chưa VAT/kg',
                      'Vốn chưa VAT (triệu)',
                      'Giá nhập có VAT/kg',
                      'Giá bán chưa VAT (VND/kg)',
                      'Giá bán chưa VAT (USD/kg)',
                      'Giá bán xuất khẩu (VND/kg)',
                      'Giá bán xuất khẩu (USD/kg)',
                    ],
                    ...computedSuppliers.map((x) => [
                      x.market,
                      x.product,
                      x.supplier,
                      x.description,
                      x.quantity,
                      x.purchasePrice,
                      x.result.buyCapital,
                      x.result.buyWithVat,
                      x.result.saleNoVatVndKg,
                      x.result.saleNoVatUsdKg,
                      x.result.saleVndKg,
                      x.result.saleUsdKg,
                    ]),
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E6DF] bg-white text-xs font-semibold text-[#172318] hover:border-[#315C32] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Xuất CSV' : 'Export CSV'}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E2E6DF] rounded-xl">
            <table className="w-full min-w-[1260px] text-xs border-collapse">
              <thead>
                <tr className="bg-[#EEF6E2]/70 text-[#172318] border-b border-[#E2E6DF]">
                  <th className="py-2.5 px-2.5 text-left font-semibold">
                    {lang === 'vi' ? 'Sản phẩm' : 'Product'}
                  </th>
                  <th className="py-2.5 px-2.5 text-left font-semibold">
                    {lang === 'vi' ? 'Nhà cung cấp' : 'Supplier'}
                  </th>
                  <th className="py-2.5 px-2.5 text-left font-semibold">
                    {lang === 'vi' ? 'Thị trường' : 'Market'}
                  </th>
                  <th className="py-2.5 px-2.5 text-left font-semibold">
                    {lang === 'vi' ? 'Mô tả / Quy cách' : 'Specification'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold">
                    {lang === 'vi' ? 'Số lượng (kg)' : 'Qty (kg)'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold">
                    {lang === 'vi' ? 'Giá nhập chưa VAT (VND/kg)' : 'Buy Excl. VAT (VND/kg)'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold">
                    {lang === 'vi' ? 'Vốn chưa VAT (tr)' : 'Capital (M VND)'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold">
                    {lang === 'vi' ? 'Giá bán chưa VAT (VND/kg)' : 'Sell Excl. VAT (VND/kg)'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold">
                    {lang === 'vi' ? 'Giá bán chưa VAT (USD/kg)' : 'Sell Excl. VAT (USD/kg)'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold bg-[#E4F0D1]/70 text-[#244625]">
                    {lang === 'vi' ? 'Giá bán xuất khẩu (VND/kg)' : 'Export Sell (VND/kg)'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold bg-[#E4F0D1]/70 text-[#244625]">
                    {lang === 'vi' ? 'Giá bán xuất khẩu (USD/kg)' : 'Export Sell (USD/kg)'}
                  </th>
                  <th className="py-2.5 px-2.5 text-left font-semibold">
                    {lang === 'vi' ? 'Điều kiện' : 'Term'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-semibold">
                    {lang === 'vi' ? 'Thao tác' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6DF]">
                {computedSuppliers.map((x) => {
                  const rowKey = `sup-${x.id}`;
                  return (
                    <tr key={x.id} className="hover:bg-[#FAFBF9]">
                      <td className="p-2 min-w-[165px]">
                        <input
                          type="text"
                          value={x.product}
                          onChange={(e) => updateSupplier(x.id, 'product', e.target.value)}
                          placeholder={lang === 'vi' ? 'Tên sản phẩm' : 'Product'}
                          className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs focus:outline-none focus:border-[#315C32]"
                        />
                      </td>
                      <td className="p-2 min-w-[115px]">
                        <input
                          type="text"
                          value={x.supplier}
                          onChange={(e) => updateSupplier(x.id, 'supplier', e.target.value)}
                          placeholder="NCC"
                          className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs focus:outline-none focus:border-[#315C32]"
                        />
                      </td>
                      <td className="p-2 min-w-[95px]">
                        <input
                          type="text"
                          value={x.market}
                          onChange={(e) => updateSupplier(x.id, 'market', e.target.value)}
                          placeholder="—"
                          className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs focus:outline-none focus:border-[#315C32]"
                        />
                      </td>
                      <td className="p-2 min-w-[180px]">
                        <input
                          type="text"
                          value={x.description}
                          onChange={(e) => updateSupplier(x.id, 'description', e.target.value)}
                          placeholder="—"
                          className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs focus:outline-none focus:border-[#315C32]"
                        />
                      </td>
                      <td className="p-2 min-w-[100px]">
                        <input
                          type="number"
                          min={0}
                          value={x.quantity}
                          onChange={(e) =>
                            updateSupplier(x.id, 'quantity', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs text-right font-mono-num focus:outline-none focus:border-[#315C32]"
                        />
                      </td>
                      <td className="p-2 min-w-[120px]">
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={x.purchasePrice}
                          onChange={(e) =>
                            updateSupplier(x.id, 'purchasePrice', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs text-right font-mono-num focus:outline-none focus:border-[#315C32]"
                        />
                      </td>
                      <td className="p-2 text-right font-mono-num text-[#5A6B5C] whitespace-nowrap">
                        {money(x.result.buyCapital)}
                      </td>
                      <td className="p-2 text-right font-mono-num font-semibold text-[#172318] whitespace-nowrap">
                        {money(x.result.saleNoVatVndKg)}
                      </td>
                      <td className="p-2 text-right font-mono-num text-[#5A6B5C] whitespace-nowrap">
                        {x.result.saleNoVatUsdKg.toFixed(2)}
                      </td>
                      <td className="p-2 text-right font-mono-num font-bold text-[#315C32] bg-[#EEF6E2]/35 whitespace-nowrap">
                        {money(x.result.saleVndKg)}
                      </td>
                      <td className="p-2 text-right font-mono-num font-bold text-[#244625] bg-[#EEF6E2]/35 whitespace-nowrap">
                        {x.result.saleUsdKg.toFixed(2)}
                      </td>
                      <td className="p-2 min-w-[82px]">
                        <select
                          value={x.delivery || params.deliveryTerm}
                          onChange={(e) =>
                            updateSupplier(x.id, 'delivery', e.target.value as DeliveryTerm)
                          }
                          className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs bg-white focus:outline-none focus:border-[#315C32]"
                        >
                          <option value="EXW">EXW</option>
                          <option value="FOB">FOB</option>
                        </select>
                      </td>
                      <td className="p-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title={
                              lang === 'vi'
                                ? 'Chuyển sang tab Báo giá khách hàng'
                                : 'Send to Quotation tab'
                            }
                            onClick={() => handlePushSupplierToQuote(x)}
                            className="p-1.5 rounded-md border border-[#E2E6DF] text-[#315C32] hover:bg-[#EEF6E2] cursor-pointer"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          {onSendToSales && (
                            <button
                              type="button"
                              title={
                                lang === 'vi'
                                  ? 'Lập phiếu báo giá Sales chính thức'
                                  : 'Create Official Sales Quote'
                              }
                              onClick={() =>
                                pushCalculatedRowToSales(
                                  x.product,
                                  x.supplier || x.market,
                                  x.quantity,
                                  x.delivery || params.deliveryTerm,
                                  x.result,
                                )
                              }
                              className="p-1.5 rounded-md border border-[#315C32]/40 bg-[#EEF6E2] text-[#315C32] hover:bg-[#315C32] hover:text-white cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onSaveRowToFirestore && (
                            <button
                              type="button"
                              disabled={savingRowKey === rowKey}
                              title={
                                lang === 'vi'
                                  ? 'Lưu vào Bảng tính đã lưu'
                                  : 'Save to Costing Sheets'
                              }
                              onClick={() =>
                                handleSaveRowToCostingSheets(
                                  rowKey,
                                  `${x.product}${x.supplier ? ` (${x.supplier})` : ''}`,
                                  x.supplier,
                                  x.quantity,
                                  x.purchasePrice,
                                  x.delivery || params.deliveryTerm,
                                  x.result,
                                )
                              }
                              className="p-1.5 rounded-md border border-[#E2E6DF] text-[#315C32] hover:bg-[#EEF6E2] disabled:opacity-50 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            title={lang === 'vi' ? 'Xóa dòng' : 'Delete row'}
                            onClick={() =>
                              setSuppliers((old) => old.filter((row) => row.id !== x.id))
                            }
                            className="p-1.5 rounded-md border border-[#E2E6DF] text-[#5A6B5C] hover:text-red-700 cursor-pointer"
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

          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              {lang === 'vi'
                ? 'Giá bán dự tính ở bảng này được tính theo thông số chung hiện tại. Đây là giá mô phỏng từ công thức Excel, hãy kiểm tra lại thông số, điều kiện giao hàng, VAT và tỷ giá trước khi dùng làm báo giá chính thức.'
                : 'Estimated selling prices use current global parameters from Tab 3. Verify delivery terms, VAT, and exchange rates before issuing an official customer quotation.'}
            </span>
          </div>
        </section>
      )}

      {/* TAB 2: CUSTOMER QUOTATION & 3-CHANNEL ANALYSIS */}
      {tab === 'quote' && (
        <section className="space-y-5">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
              <div className="text-xs font-medium text-[#5A6B5C]">
                {lang === 'vi' ? 'Tổng khối lượng báo giá' : 'Total Quotation Volume'}
              </div>
              <div className="font-display text-2xl font-bold font-mono-num text-[#172318] mt-1">
                {money(totalQty)} kg
              </div>
            </div>
            <div className="bg-[#EEF6E2] border border-[#8DBF45]/50 rounded-xl p-4">
              <div className="text-xs font-semibold text-[#315C32]">
                {lang === 'vi' ? 'Tổng giá trị dự tính (USD)' : 'Estimated Total Value (USD)'}
              </div>
              <div className="font-display text-2xl font-bold font-mono-num text-[#315C32] mt-1">
                ${money(totalUsd)} USD
              </div>
            </div>
            <div className="bg-white border border-[#8DBF45]/50 rounded-xl p-4">
              <div className="text-xs font-semibold text-[#315C32]">
                {lang === 'vi'
                  ? 'Lợi nhuận trước thuế dự tính'
                  : 'Est. Pre-tax Profit (Margin)'}
              </div>
              <div className="font-display text-2xl font-bold font-mono-num text-[#315C32] mt-1">
                {money(totalMarginMillion)} {lang === 'vi' ? 'tr' : 'M'}
              </div>
              <div className="text-[11px] font-mono-num text-[#5A6B5C] mt-0.5">
                ≈ ${money(totalMarginUsd)} USD
              </div>
            </div>
            <div className="bg-white border border-[#E2E6DF] rounded-xl p-4">
              <div className="text-xs font-medium text-[#5A6B5C]">
                {lang === 'vi' ? 'Số mặt hàng trong báo giá' : 'Quotation Line Items'}
              </div>
              <div className="font-display text-2xl font-bold font-mono-num text-[#172318] mt-1">
                {quotes.length}
              </div>
            </div>
          </div>

          {/* Quote Items Table */}
          <div className="bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-display text-base font-bold text-[#172318]">
                  {lang === 'vi'
                    ? 'Bảng tính báo giá khách hàng'
                    : 'Customer Quotation Worksheet'}
                </h4>
                <p className="text-xs text-[#5A6B5C] mt-0.5">
                  {lang === 'vi'
                    ? 'Dữ liệu khối lượng và giá nhập lấy từ file Excel. Chỉnh sửa % lợi nhuận trước thuế mặc định hoặc riêng từng dòng để tính giá bán ngay.'
                    : 'Quantities & purchase prices from Excel. Adjust default or per-row pre-tax margin (%) to recalculate selling prices live.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setQuotes((old) => [
                      ...old,
                      {
                        market: '',
                        product: '',
                        quantity: 0,
                        purchasePrice: 0,
                        purchasePriceVat: 0,
                        delivery: params.deliveryTerm,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Thêm sản phẩm báo giá' : 'Add Quote Item'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv('export-quotation.csv', [
                      [
                        'Thị trường/khách',
                        'Sản phẩm',
                        'Số lượng kg',
                        'Giá nhập chưa VAT VND/kg',
                        'Điều kiện',
                        'Lợi nhuận trước thuế (%)',
                        'Lợi nhuận trước thuế (VND/kg)',
                        'Giá bán chưa VAT (VND/kg)',
                        'Giá bán chưa VAT (USD/kg)',
                        'Giá bán xuất khẩu (VND/kg)',
                        'Giá bán xuất khẩu (USD/kg)',
                        'Giá trị đơn XK (USD)',
                      ],
                      ...computedQuotes.map((x) => {
                        const rowMarginPct = x.marginPercent ?? params.marginPercent;
                        const rowMarginVndKg =
                          x.quantity > 0
                            ? (x.result.marginValue * 1_000_000) / x.quantity
                            : 0;
                        return [
                          x.market,
                          x.product,
                          x.quantity,
                          x.purchasePrice,
                          x.delivery,
                          rowMarginPct,
                          rowMarginVndKg,
                          x.result.saleNoVatVndKg,
                          x.result.saleNoVatUsdKg,
                          x.result.saleVndKg,
                          x.result.saleUsdKg,
                          x.result.saleUsdValue,
                        ];
                      }),
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E6DF] bg-white text-xs font-semibold text-[#172318] hover:border-[#315C32] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Xuất báo giá CSV' : 'Export Quote CSV'}</span>
                </button>
                {onSendToSales && computedQuotes.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => pushAllQuotesToSales('VND')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#315C32] bg-[#EEF6E2] text-[#315C32] hover:bg-[#315C32] hover:text-white text-xs font-semibold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Gửi sang Sales (VNĐ)' : 'Send All (VND)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => pushAllQuotesToSales('USD')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#315C32] text-white hover:bg-[#244625] text-xs font-semibold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Gửi sang Sales (USD)' : 'Send All (USD)'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Quick Pre-Tax Margin Control Bar */}
            <div className="bg-[#FAFBF9] border border-[#E2E6DF] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-semibold text-[#172318]">
                  {lang === 'vi'
                    ? 'Lợi nhuận trước thuế mặc định (%):'
                    : 'Default Pre-tax Profit (%):'}
                </label>
                <div className="inline-flex items-center border border-[#E2E6DF] rounded-lg bg-white focus-within:border-[#315C32] overflow-hidden">
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={params.marginPercent}
                    onChange={(e) => setParam('marginPercent', Number(e.target.value))}
                    className="w-20 px-2.5 py-1.5 text-xs font-mono-num font-bold text-[#315C32] text-right focus:outline-none bg-transparent"
                  />
                  <span className="px-2 py-1.5 text-xs font-semibold text-[#5A6B5C] bg-[#FAFBF9] border-l border-[#E2E6DF]">
                    %
                  </span>
                </div>
                <span className="text-[11px] text-[#5A6B5C]">
                  {lang === 'vi'
                    ? 'Có thể nhập % lợi nhuận trước thuế riêng cho từng dòng trong bảng bên dưới.'
                    : 'Or override % pre-tax profit directly on individual rows below.'}
                </span>
              </div>
              {hasCustomQuoteMargins && (
                <button
                  type="button"
                  onClick={() =>
                    setQuotes((old) => old.map((q) => ({ ...q, marginPercent: undefined })))
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#315C32]/40 bg-white text-[#315C32] hover:bg-[#EEF6E2] text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>
                    {lang === 'vi'
                      ? `Áp dụng ${params.marginPercent}% cho tất cả dòng`
                      : `Apply ${params.marginPercent}% to all rows`}
                  </span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto border border-[#E2E6DF] rounded-xl">
              <table className="w-full min-w-[1380px] text-xs border-collapse">
                <thead>
                  <tr className="bg-[#EEF6E2]/70 text-[#172318] border-b border-[#E2E6DF]">
                    <th className="py-2.5 px-2.5 text-left font-semibold">
                      {lang === 'vi' ? 'Khách / Thị trường' : 'Customer / Market'}
                    </th>
                    <th className="py-2.5 px-2.5 text-left font-semibold">
                      {lang === 'vi' ? 'Sản phẩm' : 'Product'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">
                      {lang === 'vi' ? 'Số lượng (kg)' : 'Qty (kg)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">
                      {lang === 'vi' ? 'Giá nhập chưa VAT (VND/kg)' : 'Buy Excl. VAT (VND/kg)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-left font-semibold">
                      {lang === 'vi' ? 'Giao hàng' : 'Delivery'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold bg-[#EEF6E2] text-[#244625]">
                      {lang === 'vi' ? 'LN trước thuế (%)' : 'Pre-tax Profit (%)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">
                      {lang === 'vi' ? 'LN trước thuế (VND/kg)' : 'Profit (VND/kg)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">
                      {lang === 'vi' ? 'Giá bán chưa VAT (VND/kg)' : 'Sell Excl. VAT (VND/kg)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">
                      {lang === 'vi' ? 'Giá bán chưa VAT (USD/kg)' : 'Sell Excl. VAT (USD/kg)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold bg-[#E4F0D1]/70 text-[#244625]">
                      {lang === 'vi' ? 'Giá bán xuất khẩu (VND/kg)' : 'Export Sell (VND/kg)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold bg-[#E4F0D1]/70 text-[#244625]">
                      {lang === 'vi' ? 'Giá bán xuất khẩu (USD/kg)' : 'Export Sell (USD/kg)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">
                      {lang === 'vi' ? 'Giá trị đơn XK (USD)' : 'Export Value (USD)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold">
                      {lang === 'vi' ? 'Thao tác' : 'Actions'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6DF]">
                  {computedQuotes.map((x, i) => {
                    const rowKey = `quote-${i}`;
                    const effectiveMargin = x.marginPercent ?? params.marginPercent;
                    const isCustomMargin =
                      x.marginPercent !== undefined && x.marginPercent !== params.marginPercent;
                    const profitPerKg =
                      x.quantity > 0 ? (x.result.marginValue * 1_000_000) / x.quantity : 0;
                    return (
                      <tr
                        key={i}
                        className={`hover:bg-[#FAFBF9] ${
                          safeDetailIdx === i ? 'bg-[#EEF6E2]/35' : ''
                        }`}
                      >
                        <td className="p-2 min-w-[115px]">
                          <input
                            type="text"
                            value={x.market || ''}
                            onChange={(e) => updateQuote(i, 'market', e.target.value)}
                            className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs focus:outline-none focus:border-[#315C32]"
                          />
                        </td>
                        <td className="p-2 min-w-[180px]">
                          <input
                            type="text"
                            value={x.product || ''}
                            onChange={(e) => updateQuote(i, 'product', e.target.value)}
                            className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs focus:outline-none focus:border-[#315C32]"
                          />
                        </td>
                        <td className="p-2 min-w-[100px]">
                          <input
                            type="number"
                            min={0}
                            value={x.quantity}
                            onChange={(e) => updateQuote(i, 'quantity', Number(e.target.value))}
                            className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs text-right font-mono-num focus:outline-none focus:border-[#315C32]"
                          />
                        </td>
                        <td className="p-2 min-w-[120px]">
                          <input
                            type="number"
                            min={0}
                            step={500}
                            value={x.purchasePrice}
                            onChange={(e) =>
                              updateQuote(i, 'purchasePrice', Number(e.target.value))
                            }
                            className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs text-right font-mono-num focus:outline-none focus:border-[#315C32]"
                          />
                        </td>
                        <td className="p-2 min-w-[82px]">
                          <select
                            value={x.delivery || params.deliveryTerm}
                            onChange={(e) =>
                              updateQuote(i, 'delivery', e.target.value as DeliveryTerm)
                            }
                            className="w-full px-2 py-1.5 border border-[#E2E6DF] rounded-md text-xs bg-white focus:outline-none focus:border-[#315C32]"
                          >
                            <option value="EXW">EXW</option>
                            <option value="FOB">FOB</option>
                          </select>
                        </td>
                        <td className="p-2 min-w-[105px] bg-[#EEF6E2]/25">
                          <div className="flex items-center border border-[#E2E6DF] rounded-md bg-white focus-within:border-[#315C32] overflow-hidden">
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={effectiveMargin}
                              onChange={(e) =>
                                updateQuote(
                                  i,
                                  'marginPercent',
                                  e.target.value === '' ? 0 : Number(e.target.value),
                                )
                              }
                              className={`w-full min-w-0 px-2 py-1.5 text-xs text-right font-mono-num focus:outline-none bg-transparent ${
                                isCustomMargin ? 'font-bold text-[#315C32]' : 'text-[#172318]'
                              }`}
                            />
                            <span className="px-1.5 text-[11px] text-[#5A6B5C] bg-[#FAFBF9] border-l border-[#E2E6DF] py-1.5">
                              %
                            </span>
                          </div>
                        </td>
                        <td className="p-2 text-right font-mono-num font-medium text-[#315C32] whitespace-nowrap">
                          {x.quantity > 0 ? money(profitPerKg) : '—'}
                        </td>
                        <td className="p-2 text-right font-mono-num font-semibold text-[#172318] whitespace-nowrap">
                          {money(x.result.saleNoVatVndKg)}
                        </td>
                        <td className="p-2 text-right font-mono-num text-[#5A6B5C] whitespace-nowrap">
                          {x.result.saleNoVatUsdKg.toFixed(2)}
                        </td>
                        <td className="p-2 text-right font-mono-num font-bold text-[#315C32] bg-[#EEF6E2]/35 whitespace-nowrap">
                          {money(x.result.saleVndKg)}
                        </td>
                        <td className="p-2 text-right font-mono-num font-bold text-[#244625] bg-[#EEF6E2]/35 whitespace-nowrap">
                          {x.result.saleUsdKg.toFixed(2)}
                        </td>
                        <td className="p-2 text-right font-mono-num font-semibold text-[#172318] whitespace-nowrap">
                          {money(x.result.saleUsdValue)}
                        </td>
                        <td className="p-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {onSendToSales && (
                              <button
                                type="button"
                                title={
                                  lang === 'vi'
                                    ? 'Lập phiếu báo giá Sales'
                                    : 'Create Sales Quote'
                                }
                                onClick={() =>
                                  pushCalculatedRowToSales(
                                    x.product,
                                    x.market,
                                    x.quantity,
                                    x.delivery || params.deliveryTerm,
                                    x.result,
                                  )
                                }
                                className="p-1.5 rounded-md border border-[#315C32]/40 bg-[#EEF6E2] text-[#315C32] hover:bg-[#315C32] hover:text-white cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onSaveRowToFirestore && (
                              <button
                                type="button"
                                disabled={savingRowKey === rowKey}
                                title={
                                  lang === 'vi'
                                    ? 'Lưu vào Bảng tính đã lưu'
                                    : 'Save to Costing Sheets'
                                }
                                onClick={() =>
                                  handleSaveRowToCostingSheets(
                                    rowKey,
                                    `${x.product}${x.market ? ` - ${x.market}` : ''}`,
                                    x.market || 'NCC',
                                    x.quantity,
                                    x.purchasePrice,
                                    x.delivery || params.deliveryTerm,
                                    x.result,
                                    effectiveMargin,
                                  )
                                }
                                className="p-1.5 rounded-md border border-[#E2E6DF] text-[#315C32] hover:bg-[#EEF6E2] disabled:opacity-50 cursor-pointer"
                              >
                                <Save className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title={lang === 'vi' ? 'Xóa dòng' : 'Delete row'}
                              onClick={() =>
                                setQuotes((old) => old.filter((_, idx) => idx !== i))
                              }
                              className="p-1.5 rounded-md border border-[#E2E6DF] text-[#5A6B5C] hover:text-red-700 cursor-pointer"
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
          </div>

          {/* Cost Composition Breakdown */}
          <div className="bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h4 className="font-display text-base font-bold text-[#172318]">
                  {lang === 'vi'
                    ? 'Chi tiết cấu thành giá – chọn sản phẩm'
                    : 'Cost Composition Breakdown – Product Inspector'}
                </h4>
                <p className="text-xs text-[#5A6B5C] mt-0.5">
                  {lang === 'vi'
                    ? 'Vốn mua có VAT → Phí vận chuyển theo % giá trị đơn → Hao hụt/dự phòng → Phí FOB → Lãi tài chính → Margin → Quy đổi tỷ giá.'
                    : 'Capital incl. VAT → Power-regression freight % → Handling/buffer → FOB fee → Finance cost → Margin → FX conversion.'}
                </p>
              </div>
              <div className="sm:w-72">
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Sản phẩm xem chi tiết' : 'Inspect Product'}
                </label>
                <select
                  value={safeDetailIdx}
                  onChange={(e) => setSelectedDetailIdx(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                >
                  {computedQuotes.map((x, i) => (
                    <option value={i} key={i}>
                      {x.product || `#${i + 1}`} {x.market ? `(${x.market})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedDetailQuote && (
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                <div>
                  <div className="text-[11px] text-[#5A6B5C]">
                    {lang === 'vi' ? 'Vốn có VAT' : 'Capital Incl. VAT'}
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[#172318] mt-0.5">
                    {money(selectedDetailQuote.result.capitalWithVat)} {lang === 'vi' ? 'tr' : 'M'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5A6B5C]">
                    {lang === 'vi' ? 'Phí vận chuyển (hồi quy)' : 'Freight % (Regression)'}
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[#172318] mt-0.5">
                    {pct(selectedDetailQuote.result.shippingPercent)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5A6B5C]">
                    {lang === 'vi' ? 'Chi phí trực tiếp + Tài chính' : 'Direct + Finance Cost'}
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[#172318] mt-0.5">
                    {money(selectedDetailQuote.result.costIncludingFinance)}{' '}
                    {lang === 'vi' ? 'tr' : 'M'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5A6B5C] font-semibold">
                    {lang === 'vi' ? 'Giá bán chưa VAT (VND / USD)' : 'Sell Excl. VAT (VND / USD)'}
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[#172318] mt-0.5">
                    {money(selectedDetailQuote.result.saleNoVatVndKg)} / $
                    {selectedDetailQuote.result.saleNoVatUsdKg.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-lg bg-[#EEF6E2] px-2.5 py-1.5 border border-[#8DBF45]/40">
                  <div className="text-[11px] text-[#315C32] font-semibold">
                    {lang === 'vi' ? 'Giá bán xuất khẩu (VND / USD)' : 'Export Sell (VND / USD)'}
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[#315C32] mt-0.5">
                    {money(selectedDetailQuote.result.saleVndKg)} / $
                    {selectedDetailQuote.result.saleUsdKg.toFixed(2)}
                  </div>
                </div>
              </div>
            )}

            {selectedDetailQuote && onSendToSales && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    pushCalculatedRowToSales(
                      selectedDetailQuote.product,
                      selectedDetailQuote.market,
                      selectedDetailQuote.quantity,
                      selectedDetailQuote.delivery || params.deliveryTerm,
                      selectedDetailQuote.result,
                      'VND',
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#315C32] text-[#315C32] bg-white hover:bg-[#EEF6E2] text-xs font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'vi' ? 'Báo giá Sales nội địa (VNĐ)' : 'Send to Sales (VND)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    pushCalculatedRowToSales(
                      selectedDetailQuote.product,
                      selectedDetailQuote.market,
                      selectedDetailQuote.quantity,
                      selectedDetailQuote.delivery || params.deliveryTerm,
                      selectedDetailQuote.result,
                      'USD',
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#315C32] text-white hover:bg-[#244625] text-xs font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'vi' ? 'Báo giá Sales xuất khẩu (USD)' : 'Send to Sales (USD)'}
                  </span>
                </button>
              </div>
            )}

            <div className="overflow-x-auto border border-[#E2E6DF] rounded-xl">
              <table className="w-full min-w-[960px] text-xs border-collapse">
                <thead>
                  <tr className="bg-[#EEF6E2]/70 text-[#172318] border-b border-[#E2E6DF]">
                    <th className="py-2.5 px-3 text-left font-semibold">
                      {lang === 'vi' ? 'Sản phẩm' : 'Product'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Vốn mua chưa VAT (tr)' : 'Buy Excl. VAT (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Vốn có VAT (tr)' : 'Capital Incl. VAT (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Phí vận chuyển (%)' : 'Freight (%)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Chi phí trực tiếp (tr)' : 'Direct Cost (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Phí tài chính (tr)' : 'Finance Cost (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Margin (tr)' : 'Margin (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Giá trị bán (USD)' : 'Sale Value (USD)'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6DF]">
                  {computedQuotes.map((x, i) => (
                    <tr
                      key={i}
                      onClick={() => setSelectedDetailIdx(i)}
                      className={`cursor-pointer hover:bg-[#FAFBF9] ${
                        safeDetailIdx === i ? 'bg-[#EEF6E2]/60 font-medium' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 text-[#172318] font-medium">{x.product}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {money(x.result.buyCapital)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {money(x.result.capitalWithVat)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {pct(x.result.shippingPercent)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {money(x.result.costByDelivery)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {money(x.result.financeCost)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#315C32]">
                        {money(x.result.marginValue)} ({(x.marginPercent ?? params.marginPercent).toFixed(1)}%)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#172318]">
                        {money(x.result.saleUsdValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3-Model Profitability Analysis */}
          <div className="bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-4">
            <div>
              <h4 className="font-display text-base font-bold text-[#172318]">
                {lang === 'vi'
                  ? 'Phân tích hiệu quả theo 3 hình thức trong Excel (Ủy thác / Nhập–xuất / Nội địa)'
                  : '3-Channel Profitability Analysis (Entrusted / Import-Export / Domestic)'}
              </h4>
              <p className="text-xs text-[#5A6B5C] mt-0.5">
                {lang === 'vi'
                  ? 'Đối chiếu vốn, thuế VAT hoàn/nộp, lợi nhuận và biên lãi trên từng phương án bán hàng.'
                  : 'Compare capital outlay, VAT refund/payable, net profit, and margin across all three business models.'}
              </p>
            </div>

            <div className="overflow-x-auto border border-[#E2E6DF] rounded-xl">
              <table className="w-full min-w-[1160px] text-xs border-collapse">
                <thead>
                  <tr className="bg-[#EEF6E2]/70 text-[#172318] border-b border-[#E2E6DF]">
                    <th className="py-2.5 px-3 text-left font-semibold">
                      {lang === 'vi' ? 'Sản phẩm' : 'Product'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Ủy thác: vốn (tr)' : 'Entrusted: Cap (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Ủy thác: lãi (tr)' : 'Entrusted: Profit (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Ủy thác: biên lãi' : 'Entrusted: Margin'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Nhập–xuất: VAT hoàn (tr)' : 'Imp/Exp: VAT Refund (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi'
                        ? 'Nhập–xuất: lãi sau hoàn VAT (tr)'
                        : 'Imp/Exp: Profit After Refund (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Nhập–xuất: biên lãi' : 'Imp/Exp: Margin'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Nội địa: VAT nộp (tr)' : 'Domestic: VAT Payable (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Nội địa: lãi sau VAT (tr)' : 'Domestic: Profit After VAT (M)'}
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      {lang === 'vi' ? 'Nội địa: biên lãi' : 'Domestic: Margin'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6DF]">
                  {computedQuotes.map((x, i) => (
                    <tr
                      key={i}
                      className={`hover:bg-[#FAFBF9] ${
                        safeDetailIdx === i ? 'bg-[#EEF6E2]/50' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 font-medium text-[#172318]">{x.product}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {money(x.result.entrustedCapital)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#315C32] font-semibold">
                        {money(x.result.entrustedProfit)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {pct(x.result.entrustedMargin)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {money(x.result.refundableVatValue)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#315C32] font-semibold">
                        {money(x.result.importExportProfitAfterRefund)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {pct(x.result.importExportMarginAfterRefund)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {money(x.result.domesticVatPayable)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#315C32] font-semibold">
                        {money(x.result.domesticProfitAfterVat)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {pct(x.result.domesticMarginAfterVat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: SETTINGS & FEE TIERS */}
      {tab === 'settings' && (
        <section className="space-y-5">
          <div className="bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-4">
            <h4 className="font-display text-base font-bold text-[#172318]">
              {lang === 'vi' ? 'Thông số chung' : 'Global Parameters'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  VAT (%)
                </label>
                <input
                  type="number"
                  step="any"
                  value={params.vat}
                  onChange={(e) => setParam('vat', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'VAT có thể hoàn lại (%)' : 'Refundable VAT (%)'}
                </label>
                <input
                  type="number"
                  step="any"
                  value={params.refundableVat}
                  onChange={(e) => setParam('refundableVat', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Tỷ giá VND/USD' : 'Exchange Rate (VND/USD)'}
                </label>
                <input
                  type="number"
                  step="100"
                  value={params.exchangeRate}
                  onChange={(e) => setParam('exchangeRate', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Hao hụt / dự phòng (%)' : 'Handling / Buffer (%)'}
                </label>
                <input
                  type="number"
                  step="any"
                  value={params.handlingPercent}
                  onChange={(e) => setParam('handlingPercent', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Điều kiện giao hàng mặc định' : 'Default Delivery Term'}
                </label>
                <select
                  value={params.deliveryTerm}
                  onChange={(e) => setParam('deliveryTerm', e.target.value as DeliveryTerm)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                >
                  <option value="EXW">EXW</option>
                  <option value="FOB">FOB</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi'
                    ? 'Chi phí FOB (triệu VND/cont)'
                    : 'FOB Cost (Million VND/cont)'}
                </label>
                <input
                  type="number"
                  step="any"
                  value={params.fobCostMillion}
                  onChange={(e) => setParam('fobCostMillion', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi'
                    ? 'Lãi suất tài chính (%/tháng)'
                    : 'Finance Interest (%/month)'}
                </label>
                <input
                  type="number"
                  step="any"
                  value={params.interestPercentMonth}
                  onChange={(e) => setParam('interestPercentMonth', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Số tháng tính lãi' : 'Finance Duration (months)'}
                </label>
                <input
                  type="number"
                  step="any"
                  value={params.interestMonths}
                  onChange={(e) => setParam('interestMonths', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Margin trước thuế (%)' : 'Pre-tax Margin (%)'}
                </label>
                <input
                  type="number"
                  step="any"
                  value={params.marginPercent}
                  onChange={(e) => setParam('marginPercent', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Shipping by Order Value */}
            <div className="bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-3">
              <div>
                <h4 className="font-display text-sm font-bold text-[#172318]">
                  {lang === 'vi'
                    ? 'Biểu phí vận chuyển & giám sát theo giá trị đơn hàng'
                    : 'Freight & Supervision Fee by Order Value'}
                </h4>
                <p className="text-xs text-[#5A6B5C] mt-0.5">
                  {lang === 'vi'
                    ? 'Hệ thống dùng hồi quy lũy thừa y = c × x^b tương tự Excel.'
                    : 'Uses Excel power regression y = c × x^b.'}
                </p>
              </div>
              <div className="border border-[#E2E6DF] rounded-xl overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#EEF6E2]/70 text-[#172318] border-b border-[#E2E6DF]">
                      <th className="py-2 px-3 text-left font-semibold">
                        {lang === 'vi' ? 'Giá trị đơn (triệu VND)' : 'Order Value (M VND)'}
                      </th>
                      <th className="py-2 px-3 text-left font-semibold">
                        {lang === 'vi' ? 'Phí (%)' : 'Fee (%)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6DF]">
                    {params.shippingByValue.map((x, i) => (
                      <tr key={i}>
                        <td className="p-2">
                          <input
                            type="number"
                            step="any"
                            value={x.value}
                            onChange={(e) =>
                              setParam(
                                'shippingByValue',
                                params.shippingByValue.map((v, j) =>
                                  i === j ? { ...v, value: Number(e.target.value) } : v,
                                ),
                              )
                            }
                            className="w-full px-2.5 py-1.5 border border-[#E2E6DF] rounded-md font-mono-num text-xs focus:outline-none focus:border-[#315C32]"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="any"
                            value={x.percent}
                            onChange={(e) =>
                              setParam(
                                'shippingByValue',
                                params.shippingByValue.map((v, j) =>
                                  i === j ? { ...v, percent: Number(e.target.value) } : v,
                                ),
                              )
                            }
                            className="w-full px-2.5 py-1.5 border border-[#E2E6DF] rounded-md font-mono-num text-xs focus:outline-none focus:border-[#315C32]"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-xs font-mono-num text-[#5A6B5C]">
                {lang === 'vi' ? 'Hệ số hồi quy theo giá trị: ' : 'Value regression: '}
                b = {regression.b.toFixed(6)}; c = {regression.c.toFixed(6)}
              </div>
            </div>

            {/* Shipping by Weight */}
            <div className="bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-3">
              <div>
                <h4 className="font-display text-sm font-bold text-[#172318]">
                  {lang === 'vi'
                    ? 'Biểu phí vận chuyển theo khối lượng'
                    : 'Freight Rate Reference by Weight'}
                </h4>
                <p className="text-xs text-[#5A6B5C] mt-0.5">
                  {lang === 'vi'
                    ? 'Bảng tham khảo đơn giá vận chuyển VND/kg theo quy mô lô hàng.'
                    : 'Reference VND/kg freight schedule by shipment weight.'}
                </p>
              </div>
              <div className="border border-[#E2E6DF] rounded-xl overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#EEF6E2]/70 text-[#172318] border-b border-[#E2E6DF]">
                      <th className="py-2 px-3 text-left font-semibold">
                        {lang === 'vi' ? 'Khối lượng (kg)' : 'Weight (kg)'}
                      </th>
                      <th className="py-2 px-3 text-left font-semibold">
                        {lang === 'vi' ? 'Phí (VND/kg)' : 'Fee (VND/kg)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6DF]">
                    {params.shippingByWeight.map((x, i) => (
                      <tr key={i}>
                        <td className="p-2">
                          <input
                            type="number"
                            step="any"
                            value={x.kg}
                            onChange={(e) =>
                              setParam(
                                'shippingByWeight',
                                params.shippingByWeight.map((v, j) =>
                                  i === j ? { ...v, kg: Number(e.target.value) } : v,
                                ),
                              )
                            }
                            className="w-full px-2.5 py-1.5 border border-[#E2E6DF] rounded-md font-mono-num text-xs focus:outline-none focus:border-[#315C32]"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="any"
                            value={x.vndPerKg}
                            onChange={(e) =>
                              setParam(
                                'shippingByWeight',
                                params.shippingByWeight.map((v, j) =>
                                  i === j ? { ...v, vndPerKg: Number(e.target.value) } : v,
                                ),
                              )
                            }
                            className="w-full px-2.5 py-1.5 border border-[#E2E6DF] rounded-md font-mono-num text-xs focus:outline-none focus:border-[#315C32]"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-xs font-mono-num text-[#5A6B5C]">
                {lang === 'vi' ? 'Hệ số hồi quy theo kg (tham khảo): ' : 'Weight regression: '}
                b = {weightRegression.b.toFixed(6)}; c = {weightRegression.c.toFixed(6)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Saved External Supplier Sheets in Firestore */}
      {savedExternalSheets.length > 0 && (
        <section className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E6DF] flex items-center justify-between">
            <span className="text-xs font-bold text-[#172318]">
              {lang === 'vi'
                ? 'Bảng tính nhập NCC đã lưu lên hệ thống'
                : 'Saved External Supplier Costing Records'}
            </span>
            <span className="text-xs font-mono-num text-[#5A6B5C]">
              {savedExternalSheets.length}
            </span>
          </div>
          <div className="divide-y divide-[#E2E6DF] max-h-64 overflow-y-auto">
            {savedExternalSheets.map((s) => (
              <div
                key={s.id}
                className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FAFBF9]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#172318] truncate">{s.title}</div>
                  <div className="text-xs text-[#5A6B5C] font-mono-num">
                    {s.externalSupplierName ? `${s.externalSupplierName} · ` : ''}
                    {lang === 'vi' ? 'Giá nhập: ' : 'Buy: '}
                    {formatVnd(s.externalPurchasePriceVnd, lang)} ·{' '}
                    {lang === 'vi' ? 'Đề xuất (chưa VAT): ' : 'Sell (Excl. VAT): '}
                    {formatVnd(s.suggestedPreTaxPriceVnd, lang)}
                  </div>
                  {s.notes && <div className="text-[11px] text-[#5A6B5C] truncate">{s.notes}</div>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onSendToSales && (
                    <button
                      type="button"
                      title={lang === 'vi' ? 'Lập báo giá Sales' : 'Create Sales Quote'}
                      onClick={() =>
                        onSendToSales({
                          customerName: s.externalSupplierName ? '' : '',
                          contactInfo: '',
                          customerType: 'domestic_wholesale',
                          currency: 'VND',
                          notes: s.notes || s.title,
                          items: [
                            {
                              productId: s.productId || '',
                              productName: s.title,
                              quantityKg: 100,
                              unitSellPrice: Math.round(s.suggestedPreTaxPriceVnd),
                              unitCostPrice: Math.round(s.totalProductionCostVnd),
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#315C32]/40 bg-[#EEF6E2] text-[#315C32] hover:bg-[#315C32] hover:text-white text-xs font-semibold cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>{lang === 'vi' ? 'Báo giá' : 'Quote'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteSavedSheet(s.id)}
                    className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export interface ExternalFormulaQuoteItem {
  key: string;
  productName: string;
  market: string;
  quantityKg: number;
  costVndKg: number;
  sellNoVatVndKg: number;
  sellExportUsdKg: number;
  packagingSpec: string;
}

export function getExternalFormulaItemsFromStorage(): ExternalFormulaQuoteItem[] {
  const state = loadInitialWorkbook();
  const reg = powerRegression(state.params.shippingByValue, 'value', 'percent');
  const results: ExternalFormulaQuoteItem[] = [];

  state.quotes.forEach((q, idx) => {
    if (!q.product) return;
    const res = calculate(
      {
        quantity: q.quantity,
        purchasePrice: q.purchasePrice,
        delivery: q.delivery,
        marginPercent: q.marginPercent ?? state.params.marginPercent,
      },
      state.params,
      reg,
    );
    const qty = Math.max(1, safe(q.quantity));
    const costVndKg = qty > 0 ? Math.round((res.costIncludingFinance * 1_000_000) / qty) : 0;
    results.push({
      key: `quote_${idx}`,
      productName: q.product,
      market: q.market || '',
      quantityKg: qty,
      costVndKg,
      sellNoVatVndKg: Math.round(res.saleNoVatVndKg),
      sellExportUsdKg: Number(res.saleUsdKg.toFixed(2)),
      packagingSpec: 'Hàng xá · Thùng 10kg',
    });
  });

  state.suppliers.forEach((s) => {
    if (!s.product || !s.purchasePrice) return;
    const res = calculate(s, state.params, reg);
    const qty = Math.max(1, safe(s.quantity || 500));
    const costVndKg = qty > 0 ? Math.round((res.costIncludingFinance * 1_000_000) / qty) : 0;
    results.push({
      key: `sup_${s.id}`,
      productName: `${s.product}${s.supplier ? ` (${s.supplier})` : ''}`,
      market: s.market || s.supplier || '',
      quantityKg: qty,
      costVndKg,
      sellNoVatVndKg: Math.round(res.saleNoVatVndKg),
      sellExportUsdKg: Number(res.saleUsdKg.toFixed(2)),
      packagingSpec: 'Hàng xá · Thùng 10kg',
    });
  });

  return results;
}
