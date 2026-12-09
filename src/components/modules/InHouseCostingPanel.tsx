import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Download,
  RotateCcw,
  Trash2,
  Save,
  Search,
  Copy,
  Calculator,
  Package,
  SlidersHorizontal,
  Table2,
  Check,
  Info,
  Send,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatVnd } from '../../i18n';
import type { CostingSheet } from '../../types';
import type { SalesQuoteDraftInput } from './SalesModule';

export interface InHouseProduct {
  id: string;
  code: string;
  name: string;
  note: string;
  rawCost: number;
  processCost: number;
  net: number;
  packPrinted: number;
  labelExtra: number;
  directPack: number;
  indirectPack: number;
  indirectLabel: number;
  indirectUnits: number;
  displayBox: number;
  pcsPerBox: number;
  boxArrange: number;
  carton: number;
  pcsPerCarton: number;
  cartonArrange: number;
  otherPct: number;
  profitPct: number;
  discountPct: number;
  reservePct: number;
}

export interface InHouseSettings {
  rate: number;
  vat: number;
  b: number;
  c: number;
  bagPriceKg: number;
  bagWastePct: number;
  bagsPerKg: number;
}

export interface InHouseCalcResult {
  errorPct: number;
  actualNet: number;
  productCost: number;
  directPackTotal: number;
  indirectPack: number;
  boxCost: number;
  cartonCost: number;
  directCost: number;
  afterOther: number;
  afterProfit: number;
  afterDiscount: number;
  sellVnd: number;
  sellUsd: number;
  vndKg: number;
  usdKg: number;
}

export interface InHouseSavePayload {
  title: string;
  freshFruitPriceVnd: number;
  additivesCostVnd: number;
  packagingCostVnd: number;
  wastePercent: number;
  vatPercent: number;
  targetMarginPercent: number;
  totalProductionCostVnd: number;
  suggestedPreTaxPriceVnd: number;
  suggestedVatPriceVnd: number;
  notes: string;
}

const STORAGE_KEY = 'ltt_inhouse_bang3_workbook_v1';

const INITIAL_PRODUCTS: InHouseProduct[] = [
  { id: 'p18', code: 'Atex 1', name: 'Dried Mango Low sugar', note: 'Lựa miếng, Đóng 30g vào khay và seal trong bao, in hsd, đóng thùng, stick thùng', rawCost: 112500, processCost: 0, net: 100, packPrinted: 1200, labelExtra: 0, directPack: 550, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 9000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p19', code: 'Atex 2', name: 'Dried Mango Low sugar', note: 'Lựa miếng, Đóng 30g vào khay và seal trong bao, in hsd, đóng thùng, stick thùng', rawCost: 112500, processCost: 0, net: 150, packPrinted: 1500, labelExtra: 0, directPack: 720, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 10150, pcsPerCarton: 12, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p20', code: 'Atex 3', name: 'Dried Mango Low sugar', note: 'Lựa miếng, Đóng 30g vào khay và seal trong bao, in hsd, đóng thùng, stick thùng', rawCost: 112500, processCost: 0, net: 200, packPrinted: 1500, labelExtra: 0, directPack: 750, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 10450, pcsPerCarton: 12, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p21', code: 'Atex 4', name: 'Dried Mango NO ADDED SUGAR', note: '', rawCost: 175000, processCost: 0, net: 100, packPrinted: 1500, labelExtra: 0, directPack: 600, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 11000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p22', code: 'Atex 5', name: 'Dried Mango NO ADDED SUGAR', note: '', rawCost: 175000, processCost: 0, net: 200, packPrinted: 1500, labelExtra: 0, directPack: 750, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 12000, pcsPerCarton: 12, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p23', code: 'ITEM 6', name: 'Dried Mango NO ADDED SUGAR', note: '', rawCost: 175000, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p24', code: 'ITEM 7', name: 'Dried Mango chili', note: '', rawCost: 115000, processCost: 10000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p25', code: 'ITEM 8', name: 'Dried Mango giner/lime', note: '', rawCost: 115000, processCost: 30000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p26', code: 'ITEM 9', name: 'Dried Mango with orange twist', note: '', rawCost: 115000, processCost: 10000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p27', code: 'ITEM 10', name: 'Dried Mango with passion fruit juice', note: '', rawCost: 115000, processCost: 20000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p28', code: 'ITEM 11', name: 'Dried Mango dusted with mint', note: '', rawCost: 115000, processCost: 5000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p30', code: 'ITEM 13', name: 'Dried Pineapple low sugar', note: 'Giá để 170 thay vì 175k', rawCost: 170000, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p31', code: 'ITEM 14', name: 'Dried Pineapple RING low sugar', note: 'Đục lõi cost sp tăng 7% và công đục', rawCost: 181900, processCost: 4000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p32', code: 'ITEM 15', name: 'Dried Pineapple No ADDED sugar', note: 'Đục lõi cost sp tăng 7% và công đục', rawCost: 220000, processCost: 3000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p33', code: 'ITEM 16', name: 'Dried Pineapple dusted with chili', note: 'Để giá chế biến thêm ít lại để dễ ra hàng (7k thay vì 10k), giá để 170 thay vì 175', rawCost: 170000, processCost: 7000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p34', code: 'ITEM 17', name: 'Dried Pineapple infused with ginger & lime', note: 'Để giá chế biến thêm ít lại để dễ ra hàng', rawCost: 170000, processCost: 20000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p35', code: 'ITEM 18', name: 'Dried Pineapple dusted with cinnamon (RINGS)', note: 'Để giá chế biến thêm ít lại để dễ ra hàng', rawCost: 181900, processCost: 7000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p36', code: 'ITEM 19', name: 'Dried Pineapple dusted with cinnamon (Core in)', note: 'Để giá chế biến thêm ít lại để dễ ra hàng', rawCost: 170000, processCost: 7000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p37', code: 'ITEM 20', name: 'Dried Passion fruit', note: '', rawCost: 155000, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p38', code: 'ITEM 21', name: 'Dried Passion fruit strips', note: '', rawCost: 135000, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p39', code: 'ITEM 22', name: 'Dried Navel orange slice', note: 'lựa', rawCost: 210000, processCost: 5000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p40', code: 'ITEM 23', name: 'Dried Papaya', note: 'lựa lát', rawCost: 105000, processCost: 3000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p41', code: 'ITEM 24', name: 'Dried Papaya (sour coated, cuts 0.5 - 1cm)', note: '', rawCost: 105000, processCost: 5000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p42', code: 'ITEM 25', name: 'Dried Papaya with passion fruit', note: '', rawCost: 115500, processCost: 3000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p43', code: 'ITEM 26', name: 'Dried Guava White', note: '', rawCost: 150000, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p44', code: 'ITEM 27', name: 'Dried Guava PINK', note: '', rawCost: 160000, processCost: 5000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p45', code: 'ITEM 28', name: 'Dried Guava with chilli/salt', note: '', rawCost: 150000, processCost: 10000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p46', code: 'ITEM 29', name: 'Dried pomelo peel', note: '', rawCost: 145000, processCost: 10000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p47', code: 'ITEM 30', name: 'Dried pomelo peel & passion fruit', note: '', rawCost: 145000, processCost: 25000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p48', code: 'ITEM 31', name: 'Dried Jackfruit Low sugar', note: '', rawCost: 145000, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p49', code: 'ITEM 32', name: 'Dragon fruit WHITE - No added sugar', note: 'NCC ngoài, + VAT và vận chuyển', rawCost: 170000, processCost: 17000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p50', code: 'ITEM 33', name: 'Dragon fruit RED - No added sugar', note: 'NCC ngoài, + VAT và vận chuyển', rawCost: 190000, processCost: 19000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p51', code: 'ITEM 34', name: 'Dried soursop (seed in)', note: '', rawCost: 230000, processCost: 3000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p52', code: 'ITEM 35', name: 'Dried soursop (NO SEEDS)', note: '', rawCost: 235000, processCost: 3000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p53', code: 'ITEM 36', name: 'Dried Aloe Vera', note: '', rawCost: 270000, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p54', code: 'ITEM 37', name: 'Dried Artiso flower', note: 'NCC ngoài, + VAT và vận chuyển', rawCost: 120000, processCost: 18000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p55', code: 'ITEM 38', name: 'Dried Banana - no added sugar', note: 'NCC ngoài, + VAT và vận chuyển', rawCost: 90000, processCost: 9000, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p56', code: 'ITEM 39', name: 'Dried Ginger', note: 'Nhập từ bên khác 145k', rawCost: 145000, processCost: 21750, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p58', code: 'ITEM 41', name: 'Soft dried mango_ Half-dipped in Dark chocolate COMPOUND D03 (Puratos)_ Sprinkled with No', note: '', rawCost: 156937.758, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p59', code: 'ITEM 42', name: 'Soft dried mango_ Half-dipped in Matcha Compound (Nhất Hương)_ Sprinkled with No', note: '', rawCost: 149342, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p60', code: 'ITEM 43', name: 'Soft dried mango_ Half-dipped in REAL DARK CHOCOLATE 54% (Puratos)_ Sprinkled with Coconut chips (LTT)', note: '', rawCost: 207732.67, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p61', code: 'ITEM 44', name: 'Soft dried mango_ Half-dipped in Matcha Compound (Nhất Hương)_ Sprinkled with No', note: '', rawCost: 149342, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p62', code: 'ITEM 45', name: 'Soft dried pineapple_ Half-dipped in Dark chocolate COMPOUND D03 (Puratos)_ Sprinkled with No', note: '', rawCost: 203993.55800000002, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p63', code: 'ITEM 46', name: 'Soft dried orange_ Half-dipped in Dark chocolate COMPOUND D03 (Puratos)_ Sprinkled with No', note: '', rawCost: 221834.758, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p64', code: 'ITEM 47', name: 'Dried banana NO SUGAR_ Half-dipped in Dark chocolate COMPOUND D03 (Puratos)_ Sprinkled with No', note: '', rawCost: 143549.55800000002, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p65', code: 'ITEM 48', name: 'Dried banana NO SUGAR_ Half-dipped in Matcha Compound (Nhất Hương)_ Sprinkled with No', note: '', rawCost: 145953.8, processCost: 0, net: 600, packPrinted: 1500, labelExtra: 0, directPack: 1000, indirectPack: 0, indirectLabel: 0, indirectUnits: 21, displayBox: 0, pcsPerBox: 16, boxArrange: 0, carton: 15000, pcsPerCarton: 16, cartonArrange: 100, otherPct: 3, profitPct: 2, discountPct: 5, reservePct: 1 },
  { id: 'p72', code: 'ITEM 55', name: 'Mango bar', note: '', rawCost: 82000, processCost: 25000, net: 30, packPrinted: 100, labelExtra: 0, directPack: 200, indirectPack: 500, indirectLabel: 0, indirectUnits: 2, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 288, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p73', code: 'ITEM 56', name: 'Mango bar orange twist', note: '', rawCost: 90000, processCost: 25000, net: 30, packPrinted: 100, labelExtra: 0, directPack: 200, indirectPack: 500, indirectLabel: 0, indirectUnits: 2, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 288, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p74', code: 'ITEM 57', name: 'Guava bar', note: '', rawCost: 150000, processCost: 25000, net: 30, packPrinted: 100, labelExtra: 0, directPack: 200, indirectPack: 500, indirectLabel: 0, indirectUnits: 2, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 288, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p75', code: 'ITEM 58', name: 'Papaya bar', note: '', rawCost: 100000, processCost: 25000, net: 30, packPrinted: 100, labelExtra: 0, directPack: 200, indirectPack: 500, indirectLabel: 0, indirectUnits: 2, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 288, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p76', code: 'ITEM 59', name: 'Pineapple bar', note: '', rawCost: 150000, processCost: 25000, net: 30, packPrinted: 100, labelExtra: 0, directPack: 200, indirectPack: 500, indirectLabel: 0, indirectUnits: 2, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 288, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p77', code: 'ITEM 60', name: 'Passion fruit bar', note: '', rawCost: 120000, processCost: 25000, net: 30, packPrinted: 100, labelExtra: 0, directPack: 200, indirectPack: 500, indirectLabel: 0, indirectUnits: 2, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 288, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p78', code: 'ITEM 61', name: 'Jackfruit bar', note: '', rawCost: 150000, processCost: 25000, net: 30, packPrinted: 100, labelExtra: 0, directPack: 200, indirectPack: 500, indirectLabel: 0, indirectUnits: 2, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 288, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p79', code: 'ITEM 62', name: 'Dragon fruit bar (red)', note: '', rawCost: 190000, processCost: 30000, net: 30, packPrinted: 100, labelExtra: 0, directPack: 200, indirectPack: 500, indirectLabel: 0, indirectUnits: 2, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 288, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p82', code: 'ITEM 65', name: 'Mango bar', note: '', rawCost: 82000, processCost: 20000, net: 15, packPrinted: 70, labelExtra: 0, directPack: 100, indirectPack: 500, indirectLabel: 0, indirectUnits: 3, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 432, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p83', code: 'ITEM 66', name: 'Guava bar', note: '', rawCost: 150000, processCost: 20000, net: 15, packPrinted: 70, labelExtra: 0, directPack: 100, indirectPack: 500, indirectLabel: 0, indirectUnits: 3, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 432, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p84', code: 'ITEM 67', name: 'Papaya bar', note: '', rawCost: 100000, processCost: 20000, net: 15, packPrinted: 70, labelExtra: 0, directPack: 100, indirectPack: 500, indirectLabel: 0, indirectUnits: 3, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 432, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p85', code: 'ITEM 68', name: 'Pineapple bar', note: '', rawCost: 150000, processCost: 20000, net: 15, packPrinted: 70, labelExtra: 0, directPack: 100, indirectPack: 500, indirectLabel: 0, indirectUnits: 3, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 432, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p86', code: 'ITEM 69', name: 'Passion fruit bar', note: '', rawCost: 120000, processCost: 20000, net: 15, packPrinted: 70, labelExtra: 0, directPack: 100, indirectPack: 500, indirectLabel: 0, indirectUnits: 3, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 432, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p87', code: 'ITEM 70', name: 'Jackfruit bar', note: '', rawCost: 150000, processCost: 20000, net: 15, packPrinted: 70, labelExtra: 0, directPack: 100, indirectPack: 500, indirectLabel: 0, indirectUnits: 3, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 432, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
  { id: 'p88', code: 'ITEM 71', name: 'Dragon fruit bar (red)', note: '', rawCost: 190000, processCost: 30000, net: 15, packPrinted: 70, labelExtra: 0, directPack: 100, indirectPack: 500, indirectLabel: 0, indirectUnits: 3, displayBox: 8000, pcsPerBox: 24, boxArrange: 50, carton: 22000, pcsPerCarton: 432, cartonArrange: 20, otherPct: 6, profitPct: 1.5, discountPct: 5, reservePct: 1 },
];

const INITIAL_SETTINGS: InHouseSettings = {
  rate: 25700,
  vat: 8,
  b: -0.40380928925355714,
  c: 19.52025382679067,
  bagPriceKg: 82000,
  bagWastePct: 7,
  bagsPerKg: 105,
};

const money = (n: number): string =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Number.isFinite(n) ? n : 0);

const decimal = (n: number, d = 2): string =>
  new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  }).format(Number.isFinite(n) ? n : 0);

function calculate(p: InHouseProduct, s: InHouseSettings): InHouseCalcResult {
  const baseKg = p.rawCost + p.processCost;
  const errorPct = p.net > 0 ? s.c * Math.pow(p.net, s.b) : 0;
  const actualNet = p.net * (1 + errorPct / 100);
  const productCost = (baseKg * actualNet) / 1000;
  const printedPackVat = p.packPrinted * (1 + s.vat / 100);
  const directPackTotal = printedPackVat + p.labelExtra;
  const indirectPack =
    p.indirectPack > 0 ? (p.indirectPack + p.indirectLabel) / Math.max(p.indirectUnits, 1) : 0;
  const boxCost =
    p.displayBox > 0
      ? (p.displayBox * (1 + s.vat / 100)) / Math.max(p.pcsPerBox, 1) + p.boxArrange
      : 0;
  const cartonCost =
    p.carton > 0
      ? (p.carton * (1 + s.vat / 100)) / Math.max(p.pcsPerCarton, 1) + p.cartonArrange
      : 0;
  const directCost =
    productCost + directPackTotal + indirectPack + p.directPack + boxCost + cartonCost;
  const afterOther = directCost / Math.max(0.01, 1 - p.otherPct / 100);
  const afterProfit = afterOther / Math.max(0.01, 1 - p.profitPct / 100);
  const afterDiscount = afterProfit / Math.max(0.01, 1 - p.discountPct / 100);
  const sellVnd = afterDiscount / Math.max(0.01, 1 - p.reservePct / 100);
  const sellUsd = sellVnd / Math.max(1, s.rate);
  return {
    errorPct,
    actualNet,
    productCost,
    directPackTotal,
    indirectPack,
    boxCost,
    cartonCost,
    directCost,
    afterOther,
    afterProfit,
    afterDiscount,
    sellVnd,
    sellUsd,
    vndKg: (sellVnd * 1000) / Math.max(p.net, 1),
    usdKg: (sellUsd * 1000) / Math.max(p.net, 1),
  };
}

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  suffix?: string;
  step?: number;
}

const NumberField: React.FC<NumberFieldProps> = ({
  label,
  value,
  onChange,
  suffix = '',
  step = 1,
}) => (
  <div>
    <label className="block text-xs font-semibold text-[#172318] mb-1">{label}</label>
    <div className="flex items-center border border-[#E2E6DF] rounded-lg bg-white focus-within:border-[#315C32] overflow-hidden">
      <input
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full min-w-0 px-3 py-2 text-sm font-mono-num focus:outline-none bg-transparent"
      />
      {suffix && (
        <span className="px-2.5 text-xs font-medium text-[#5A6B5C] bg-[#FAFBF9] border-l border-[#E2E6DF] py-2">
          {suffix}
        </span>
      )}
    </div>
  </div>
);

interface InHouseCostingPanelProps {
  onSaveProductToFirestore?: (payload: InHouseSavePayload) => Promise<void>;
  savedInHouseSheets: CostingSheet[];
  onDeleteSavedSheet: (id: string) => Promise<void>;
  onSendToSales?: (draft: SalesQuoteDraftInput) => void;
}

interface StoredState {
  products: InHouseProduct[];
  settings: InHouseSettings;
}

function loadInitialState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
        return {
          products: parsed.products,
          settings: { ...INITIAL_SETTINGS, ...(parsed.settings || {}) },
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { products: INITIAL_PRODUCTS, settings: INITIAL_SETTINGS };
}

export const InHouseCostingPanel: React.FC<InHouseCostingPanelProps> = ({
  onSaveProductToFirestore,
  savedInHouseSheets,
  onDeleteSavedSheet,
  onSendToSales,
}) => {
  const { lang } = useApp();
  const initialState = useMemo(() => loadInitialState(), []);

  const [products, setProducts] = useState<InHouseProduct[]>(initialState.products);
  const [settings, setSettings] = useState<InHouseSettings>(initialState.settings);
  const [active, setActive] = useState<string>(initialState.products[3]?.id || 'p21');
  const [tab, setTab] = useState<'calc' | 'quote' | 'settings' | 'all'>('calc');
  const [search, setSearch] = useState('');
  const [quantity, setQuantity] = useState(5000);
  const [shipping, setShipping] = useState(10000000);
  const [packing, setPacking] = useState('75g/ bag, 100bags/carton');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ products, settings }));
    } catch {
      // ignore storage quota errors
    }
  }, [products, settings]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => `${p.name} ${p.code}`.toLowerCase().includes(q));
  }, [products, search]);

  const selected = useMemo(
    () => products.find((p) => p.id === active) || products[0],
    [products, active],
  );

  const result = useMemo(
    () => (selected ? calculate(selected, settings) : null),
    [selected, settings],
  );

  const setProduct = <K extends keyof InHouseProduct>(
    id: string,
    key: K,
    value: InHouseProduct[K],
  ) => {
    setProducts((old) => old.map((p) => (p.id === id ? { ...p, [key]: value } : p)));
  };

  const setParam = <K extends keyof InHouseSettings>(key: K, value: number) => {
    setSettings((old) => ({ ...old, [key]: value }));
  };

  const quote = useMemo(() => {
    if (!selected || !result) return null;
    const crt = result.sellUsd * selected.pcsPerCarton;
    const box = crt * 24;
    const six = box * 6;
    return { crt, box, six };
  }, [selected, result]);

  const exportCsv = () => {
    const head = [
      'Mã',
      'Tên sản phẩm',
      'Net g',
      'Giá nguyên liệu/kg',
      'Chế biến/kg',
      'Net thực tế g',
      'Cost SP/túi',
      'Tổng cost trực tiếp',
      'Giá bán VND/túi',
      'Giá bán USD/túi',
      'VND/kg net',
      'USD/kg net',
    ];
    const rows = products.map((p) => {
      const c = calculate(p, settings);
      return [
        p.code,
        p.name,
        p.net,
        p.rawCost,
        p.processCost,
        c.actualNet,
        c.productCost,
        c.directCost,
        c.sellVnd,
        c.sellUsd,
        c.vndKg,
        c.usdKg,
      ];
    });
    const csv = [head, ...rows]
      .map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Bang_3_Atex_France.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const addProduct = () => {
    const id = 'new-' + Date.now();
    setProducts((old) => [
      ...old,
      {
        id,
        code: lang === 'vi' ? 'MỚI' : 'NEW',
        name: lang === 'vi' ? 'Sản phẩm mới' : 'New Product',
        note: '',
        rawCost: 0,
        processCost: 0,
        net: 100,
        packPrinted: 0,
        labelExtra: 0,
        directPack: 0,
        indirectPack: 0,
        indirectLabel: 0,
        indirectUnits: 21,
        displayBox: 0,
        pcsPerBox: 16,
        boxArrange: 0,
        carton: 0,
        pcsPerCarton: 16,
        cartonArrange: 0,
        otherPct: 3,
        profitPct: 2,
        discountPct: 5,
        reservePct: 1,
      },
    ]);
    setActive(id);
    setTab('calc');
    setConfirmDeleteId(null);
  };

  const handleDeleteProduct = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setProducts((old) => {
      const remaining = old.filter((p) => p.id !== id);
      if (remaining.length > 0 && active === id) {
        setActive(remaining[0].id);
      }
      return remaining;
    });
    setConfirmDeleteId(null);
  };

  const handleResetAll = () => {
    setProducts(INITIAL_PRODUCTS);
    setSettings(INITIAL_SETTINGS);
    setActive('p21');
    setConfirmDeleteId(null);
    setStatusMessage(
      lang === 'vi'
        ? 'Đã khôi phục toàn bộ Bảng 3 về số liệu Excel gốc.'
        : 'Restored Sheet 3 to original Excel defaults.',
    );
  };

  const handleSaveToFirestore = async (p: InHouseProduct) => {
    if (!onSaveProductToFirestore) return;
    setSavingId(p.id);
    setStatusMessage(null);
    try {
      const c = calculate(p, settings);
      const scalePerKg = 1000 / Math.max(1, p.net);
      const packagingPerKg = Math.round(
        (c.directPackTotal + c.indirectPack + p.directPack + c.boxCost + c.cartonCost) *
          scalePerKg,
      );
      const totalCostPerKg = Math.round(c.directCost * scalePerKg);
      const preTaxVndKg = Math.round(c.vndKg);
      const vatVndKg = Math.round(c.vndKg * (1 + settings.vat / 100));

      await onSaveProductToFirestore({
        title: `${p.code ? `${p.code} - ` : ''}${p.name}`,
        freshFruitPriceVnd: Math.max(0, Math.round(p.rawCost)),
        additivesCostVnd: Math.max(0, Math.round(p.processCost)),
        packagingCostVnd: Math.max(0, packagingPerKg),
        wastePercent: Math.min(99, Math.max(0, Number(c.errorPct.toFixed(2)))),
        vatPercent: Math.min(50, Math.max(0, Number(settings.vat))),
        targetMarginPercent: Math.min(99, Math.max(0, Number(p.profitPct))),
        totalProductionCostVnd: Math.max(0, totalCostPerKg),
        suggestedPreTaxPriceVnd: Math.max(0, preTaxVndKg),
        suggestedVatPriceVnd: Math.max(0, vatVndKg),
        notes: `Bảng 3 (${p.net}g/túi) | Giá bán/túi: ${money(c.sellVnd)} đ ($${decimal(
          c.sellUsd,
          4,
        )}) | Quy kg net: ${money(c.vndKg)} đ ($${decimal(c.usdKg, 2)})`,
      });
      setStatusMessage(
        lang === 'vi'
          ? `Đã lưu "${p.name}" (${p.net}g) vào danh sách Bảng tính đã lưu.`
          : `Saved "${p.name}" (${p.net}g) to Saved Costing Sheets.`,
      );
    } finally {
      setSavingId(null);
    }
  };

  const pushInHouseToSales = (
    p: InHouseProduct,
    forceCurrency: 'VND' | 'USD' = 'VND',
    qtyKg = 100,
    extraNote?: string,
  ) => {
    if (!onSendToSales) return;
    const c = calculate(p, settings);
    const scalePerKg = 1000 / Math.max(1, p.net);
    const costPerKgVnd = Math.round(c.directCost * scalePerKg);
    const sellPerKgVnd = Math.round(c.vndKg);
    const rate = Math.max(1, settings.rate || 25700);

    onSendToSales({
      customerName: '',
      contactInfo: '',
      customerType: forceCurrency === 'USD' ? 'export' : 'domestic_wholesale',
      currency: forceCurrency,
      exchangeRate: rate,
      notes:
        extraNote ||
        `Bảng 3 (${p.code} · ${p.net}g/túi) · Giá bán túi: ${money(c.sellVnd)} đ ($${decimal(c.sellUsd, 4)})`,
      items: [
        {
          productId: '',
          productName: `${p.name} (${p.net}g)`,
          packagingSpec: `Túi ${p.net}g · ${p.pcsPerCarton} túi/thùng`,
          quantityKg: Math.max(1, Number(qtyKg.toFixed(1))),
          unitSellPrice:
            forceCurrency === 'USD' ? Number(c.usdKg.toFixed(2)) : sellPerKgVnd,
          unitCostPrice:
            forceCurrency === 'USD'
              ? Number((costPerKgVnd / rate).toFixed(2))
              : costPerKgVnd,
        },
      ],
    });
  };

  return (
    <div className="space-y-5">
      {/* Banner Header */}
      <div className="bg-[#315C32] text-white rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold">
            {lang === 'vi'
              ? 'Bảng 3 · Tính giá chế biến & đóng gói lẻ tại xưởng (Atex France)'
              : 'Sheet 3 · In-House Processing & Retail Packaging Costing (Atex France)'}
          </h3>
          <p className="text-xs text-[#D7EAD0] mt-1">
            {lang === 'vi'
              ? 'Tính giá thành theo trọng lượng túi (g), sai số đóng gói, bao bì trực tiếp/gián tiếp, hộp trưng bày, thùng carton & quy đổi kg net.'
              : 'Unit bag costing by net weight (g), packing tolerance regression, primary/secondary packaging, display box, carton & kg net conversion.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetAll}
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
            onClick={() => setTab('calc')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'calc'
                ? 'bg-[#315C32] text-white'
                : 'bg-white border border-[#E2E6DF] text-[#172318] hover:border-[#315C32]'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? '1. Tính giá sản phẩm' : '1. Product Costing'}</span>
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
            <Package className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? '2. Báo giá & đơn hàng' : '2. Quotation & Orders'}</span>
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
            <span>{lang === 'vi' ? '3. Thông số & bao bì' : '3. Parameters & Packaging'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('all')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'all'
                ? 'bg-[#315C32] text-white'
                : 'bg-white border border-[#E2E6DF] text-[#172318] hover:border-[#315C32]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? '4. Danh sách giá' : '4. Price Directory'}</span>
          </button>
        </div>

        {statusMessage && (
          <div className="text-xs font-medium text-[#315C32] bg-[#EEF6E2] border border-[#8DBF45]/50 px-3 py-1.5 rounded-lg">
            {statusMessage}
          </div>
        )}
      </div>

      {/* TAB 1: PRODUCT COSTING CALCULATOR */}
      {tab === 'calc' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Product List */}
          <aside className="lg:col-span-4 bg-white border border-[#E2E6DF] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[#172318]">
                {lang === 'vi' ? 'Danh sách sản phẩm' : 'Product Catalog'} ({list.length})
              </h4>
              <button
                type="button"
                onClick={addProduct}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Thêm' : 'Add'}</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5A6B5C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={lang === 'vi' ? 'Tìm mã hoặc tên sản phẩm...' : 'Search code or name...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
              />
            </div>

            <div className="space-y-1.5 max-h-[680px] overflow-y-auto pr-1">
              {list.map((p) => {
                const c = calculate(p, settings);
                const isSelected = active === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setActive(p.id);
                      setConfirmDeleteId(null);
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#EEF6E2] border-[#315C32]'
                        : 'bg-white border-[#E2E6DF] hover:bg-[#FAFBF9]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#172318] leading-snug">{p.name}</div>
                    <div className="text-[11px] text-[#5A6B5C] font-mono-num mt-0.5">
                      {p.code} · {p.net}g · {money(c.sellVnd)} đ/túi
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Detail Editor */}
          <section className="lg:col-span-8 bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-5">
            {selected && result && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E2E6DF]">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={selected.code}
                        onChange={(e) => setProduct(selected.id, 'code', e.target.value)}
                        className="px-2.5 py-1 text-xs font-bold text-[#315C32] bg-[#EEF6E2] border border-[#8DBF45]/50 rounded-md w-28 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={selected.name}
                        onChange={(e) => setProduct(selected.id, 'name', e.target.value)}
                        className="flex-1 min-w-[200px] px-2.5 py-1 text-sm font-bold text-[#172318] border border-[#E2E6DF] rounded-md focus:outline-none focus:border-[#315C32]"
                      />
                    </div>
                    <input
                      type="text"
                      value={selected.note}
                      onChange={(e) => setProduct(selected.id, 'note', e.target.value)}
                      placeholder={
                        lang === 'vi'
                          ? 'Ghi chú quy trình chế biến / đóng gói...'
                          : 'Processing / packing note...'
                      }
                      className="w-full px-2.5 py-1.5 text-xs text-[#5A6B5C] border border-[#E2E6DF] rounded-md focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onSendToSales && (
                      <button
                        type="button"
                        onClick={() => pushInHouseToSales(selected, 'VND', 100)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#315C32] bg-[#EEF6E2] text-[#315C32] hover:bg-[#315C32] hover:text-white text-xs font-semibold cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{lang === 'vi' ? 'Lập báo giá Sales' : 'Send to Sales'}</span>
                      </button>
                    )}
                    {onSaveProductToFirestore && (
                      <button
                        type="button"
                        disabled={savingId === selected.id}
                        onClick={() => handleSaveToFirestore(selected)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-50 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{lang === 'vi' ? 'Lưu bảng tính' : 'Save'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={exportCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E6DF] bg-white text-xs font-semibold text-[#172318] hover:border-[#315C32] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Xuất CSV' : 'Export CSV'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(selected.id)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        confirmDeleteId === selected.id
                          ? 'bg-red-600 text-white border-red-600'
                          : 'border-[#E2E6DF] bg-white text-[#5A6B5C] hover:text-red-700'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {confirmDeleteId === selected.id
                          ? lang === 'vi'
                            ? 'Xác nhận xóa?'
                            : 'Confirm?'
                          : lang === 'vi'
                          ? 'Xóa'
                          : 'Delete'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* 1. Raw Material & Weight */}
                <div className="space-y-3">
                  <div className="text-xs font-bold text-[#315C32]">
                    {lang === 'vi' ? '1. Nguyên liệu & khối lượng' : '1. Raw Materials & Net Weight'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <NumberField
                      label={lang === 'vi' ? 'Cost xá sản phẩm (VND/kg)' : 'Bulk Cost (VND/kg)'}
                      value={selected.rawCost}
                      onChange={(v) => setProduct(selected.id, 'rawCost', v)}
                    />
                    <NumberField
                      label={
                        lang === 'vi' ? 'Cost chế biến thêm (VND/kg)' : 'Extra Processing (VND/kg)'
                      }
                      value={selected.processCost}
                      onChange={(v) => setProduct(selected.id, 'processCost', v)}
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Net yêu cầu (g/túi)' : 'Target Net (g/bag)'}
                      value={selected.net}
                      onChange={(v) => setProduct(selected.id, 'net', v)}
                      suffix="g"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                      <div className="text-[11px] text-[#5A6B5C]">
                        {lang === 'vi' ? 'Sai số đóng gói' : 'Packing Tolerance'}
                      </div>
                      <div className="text-sm font-bold font-mono-num text-[#172318] mt-0.5">
                        {decimal(result.errorPct, 3)}%
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                      <div className="text-[11px] text-[#5A6B5C]">
                        {lang === 'vi' ? 'Net thực tế (g)' : 'Actual Net (g)'}
                      </div>
                      <div className="text-sm font-bold font-mono-num text-[#172318] mt-0.5">
                        {decimal(result.actualNet)} g
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#EEF6E2] border border-[#8DBF45]/40">
                      <div className="text-[11px] text-[#315C32] font-medium">
                        {lang === 'vi' ? 'Cost sản phẩm / túi' : 'Product Cost / Bag'}
                      </div>
                      <div className="text-sm font-bold font-mono-num text-[#315C32] mt-0.5">
                        {money(result.productCost)} đ
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                      <div className="text-[11px] text-[#5A6B5C]">
                        {lang === 'vi' ? 'Cost nguyên liệu tổng / kg' : 'Total Raw + Process / kg'}
                      </div>
                      <div className="text-sm font-bold font-mono-num text-[#172318] mt-0.5">
                        {money(selected.rawCost + selected.processCost)} đ
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Direct Packaging */}
                <div className="pt-4 border-t border-[#E2E6DF] space-y-3">
                  <div className="text-xs font-bold text-[#315C32]">
                    {lang === 'vi' ? '2. Bao bì trực tiếp' : '2. Primary Packaging'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <NumberField
                      label={
                        lang === 'vi' ? 'Bao bì đã in nhãn (VND/pc)' : 'Printed Pouch (VND/pc)'
                      }
                      value={selected.packPrinted}
                      onChange={(v) => setProduct(selected.id, 'packPrinted', v)}
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Nhãn phụ (VND/pc)' : 'Extra Label (VND/pc)'}
                      value={selected.labelExtra}
                      onChange={(v) => setProduct(selected.id, 'labelExtra', v)}
                    />
                    <NumberField
                      label={
                        lang === 'vi'
                          ? 'Công đóng gói trực tiếp (VND/pc)'
                          : 'Direct Packing Labor (VND/pc)'
                      }
                      value={selected.directPack}
                      onChange={(v) => setProduct(selected.id, 'directPack', v)}
                    />
                  </div>
                  <p className="text-xs text-[#5A6B5C]">
                    {lang === 'vi'
                      ? `Bao bì đã in nhãn được tự động cộng VAT (${settings.vat}%) theo thông số, sau đó cộng nhãn phụ.`
                      : `Printed pouch cost automatically includes ${settings.vat}% VAT before adding extra labels.`}
                  </p>
                </div>

                {/* 3. Indirect Packaging, Display Box & Carton */}
                <div className="pt-4 border-t border-[#E2E6DF] space-y-3">
                  <div className="text-xs font-bold text-[#315C32]">
                    {lang === 'vi'
                      ? '3. Bao bì gián tiếp, hộp & thùng carton'
                      : '3. Secondary Packaging, Display Box & Carton'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <NumberField
                      label={lang === 'vi' ? 'Cost bao bì gián tiếp (VND)' : 'Indirect Pack Cost'}
                      value={selected.indirectPack}
                      onChange={(v) => setProduct(selected.id, 'indirectPack', v)}
                    />
                    <NumberField
                      label={
                        lang === 'vi' ? 'Nhãn phụ gián tiếp (VND)' : 'Indirect Extra Label'
                      }
                      value={selected.indirectLabel}
                      onChange={(v) => setProduct(selected.id, 'indirectLabel', v)}
                    />
                    <NumberField
                      label={
                        lang === 'vi' ? 'Số đơn vị bao bì gián tiếp' : 'Units per Indirect Pack'
                      }
                      value={selected.indirectUnits}
                      onChange={(v) => setProduct(selected.id, 'indirectUnits', v)}
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Giá hộp trưng bày (VND/hộp)' : 'Display Box (VND)'}
                      value={selected.displayBox}
                      onChange={(v) => setProduct(selected.id, 'displayBox', v)}
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Số túi / hộp' : 'Bags / Box'}
                      value={selected.pcsPerBox}
                      onChange={(v) => setProduct(selected.id, 'pcsPerBox', v)}
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Công xếp hộp (VND/túi)' : 'Box Packing Labor'}
                      value={selected.boxArrange}
                      onChange={(v) => setProduct(selected.id, 'boxArrange', v)}
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Giá thùng carton (VND/thùng)' : 'Carton Cost (VND)'}
                      value={selected.carton}
                      onChange={(v) => setProduct(selected.id, 'carton', v)}
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Số túi / thùng' : 'Bags / Carton'}
                      value={selected.pcsPerCarton}
                      onChange={(v) => setProduct(selected.id, 'pcsPerCarton', v)}
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Công xếp thùng (VND/túi)' : 'Carton Packing Labor'}
                      value={selected.cartonArrange}
                      onChange={(v) => setProduct(selected.id, 'cartonArrange', v)}
                    />
                  </div>
                </div>

                {/* 4. Overhead, Profit & Discount */}
                <div className="pt-4 border-t border-[#E2E6DF] space-y-3">
                  <div className="text-xs font-bold text-[#315C32]">
                    {lang === 'vi'
                      ? '4. Chi phí khác, lợi nhuận & chiết khấu'
                      : '4. Overhead, Profit Margin & Discounts'}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <NumberField
                      label={lang === 'vi' ? 'Chi phí khác (%)' : 'Other Cost (%)'}
                      value={selected.otherPct}
                      onChange={(v) => setProduct(selected.id, 'otherPct', v)}
                      step={0.1}
                      suffix="%"
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Lợi nhuận LTT (%)' : 'LTT Profit (%)'}
                      value={selected.profitPct}
                      onChange={(v) => setProduct(selected.id, 'profitPct', v)}
                      step={0.1}
                      suffix="%"
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Chiết khấu NLF (%)' : 'NLF Discount (%)'}
                      value={selected.discountPct}
                      onChange={(v) => setProduct(selected.id, 'discountPct', v)}
                      step={0.1}
                      suffix="%"
                    />
                    <NumberField
                      label={lang === 'vi' ? 'Dự phòng QT (%)' : 'Intl Reserve (%)'}
                      value={selected.reservePct}
                      onChange={(v) => setProduct(selected.id, 'reservePct', v)}
                      step={0.1}
                      suffix="%"
                    />
                  </div>
                </div>

                {/* 5. Results & Breakdown Table */}
                <div className="pt-4 border-t border-[#E2E6DF] space-y-4">
                  <div className="text-xs font-bold text-[#315C32]">
                    {lang === 'vi' ? '5. Kết quả & bảng phân tích' : '5. Results & Breakdown'}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                      <div className="text-[11px] text-[#5A6B5C]">
                        {lang === 'vi' ? 'Tổng costs trực tiếp / túi' : 'Direct Cost / Bag'}
                      </div>
                      <div className="text-base font-bold font-mono-num text-[#172318] mt-0.5">
                        {money(result.directCost)} đ
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#EEF6E2] border border-[#8DBF45]/50">
                      <div className="text-[11px] text-[#315C32] font-semibold">
                        {lang === 'vi' ? 'Giá bán VND / túi' : 'Selling Price VND / Bag'}
                      </div>
                      <div className="text-base font-bold font-mono-num text-[#315C32] mt-0.5">
                        {money(result.sellVnd)} đ
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#315C32] text-white">
                      <div className="text-[11px] text-[#C8E89A] font-medium">
                        {lang === 'vi' ? 'Giá bán USD / túi' : 'Selling Price USD / Bag'}
                      </div>
                      <div className="text-base font-bold font-mono-num mt-0.5">
                        ${decimal(result.sellUsd, 4)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                      <div className="text-[11px] text-[#5A6B5C]">
                        {lang === 'vi' ? 'Giá quy lại VND / kg net' : 'Equivalent VND / kg net'}
                      </div>
                      <div className="text-base font-bold font-mono-num text-[#172318] mt-0.5">
                        {money(result.vndKg)} đ
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                      <div className="text-[11px] text-[#5A6B5C]">
                        {lang === 'vi' ? 'Giá quy lại USD / kg net' : 'Equivalent USD / kg net'}
                      </div>
                      <div className="text-base font-bold font-mono-num text-[#172318] mt-0.5">
                        ${decimal(result.usdKg, 4)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                      <div className="text-[11px] text-[#5A6B5C]">
                        {lang === 'vi' ? 'Net thực tế / túi' : 'Actual Net / Bag'}
                      </div>
                      <div className="text-base font-bold font-mono-num text-[#172318] mt-0.5">
                        {decimal(result.actualNet)} g
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-[#E2E6DF] rounded-xl">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#EEF6E2]/70 text-[#172318] border-b border-[#E2E6DF]">
                          <th className="py-2.5 px-3 text-left font-semibold">
                            {lang === 'vi' ? 'Khoản mục' : 'Cost Item'}
                          </th>
                          <th className="py-2.5 px-3 text-right font-semibold">VND / túi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E6DF]">
                        <tr>
                          <td className="py-2 px-3">Cost sản phẩm</td>
                          <td className="py-2 px-3 text-right font-mono-num">
                            {money(result.productCost)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3">Bao bì trực tiếp + VAT + nhãn</td>
                          <td className="py-2 px-3 text-right font-mono-num">
                            {money(result.directPackTotal)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3">Bao bì gián tiếp phân bổ</td>
                          <td className="py-2 px-3 text-right font-mono-num">
                            {money(result.indirectPack)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3">Công đóng gói trực tiếp</td>
                          <td className="py-2 px-3 text-right font-mono-num">
                            {money(selected.directPack)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3">Hộp trưng bày phân bổ</td>
                          <td className="py-2 px-3 text-right font-mono-num">
                            {money(result.boxCost)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3">Thùng carton phân bổ</td>
                          <td className="py-2 px-3 text-right font-mono-num">
                            {money(result.cartonCost)}
                          </td>
                        </tr>
                        <tr className="bg-[#FAFBF9] font-bold">
                          <td className="py-2 px-3 text-[#172318]">Tổng chi phí trực tiếp</td>
                          <td className="py-2 px-3 text-right font-mono-num text-[#172318]">
                            {money(result.directCost)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3">Sau chi phí khác ({selected.otherPct}%)</td>
                          <td className="py-2 px-3 text-right font-mono-num">
                            {money(result.afterOther)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3">Sau lợi nhuận LTT ({selected.profitPct}%)</td>
                          <td className="py-2 px-3 text-right font-mono-num">
                            {money(result.afterProfit)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3">
                            Sau chiết khấu NLF ({selected.discountPct}%)
                          </td>
                          <td className="py-2 px-3 text-right font-mono-num">
                            {money(result.afterDiscount)}
                          </td>
                        </tr>
                        <tr className="bg-[#EEF6E2]/60 font-bold text-[#315C32]">
                          <td className="py-2.5 px-3">Giá bán sau dự phòng ({selected.reservePct}%)</td>
                          <td className="py-2.5 px-3 text-right font-mono-num">
                            {money(result.sellVnd)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: QUOTATION & ORDERS */}
      {tab === 'quote' && selected && result && quote && (
        <section className="bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-5">
          <div>
            <h4 className="font-display text-base font-bold text-[#172318]">
              {lang === 'vi'
                ? 'Báo giá & tính giá trị đơn hàng'
                : 'Export Quotation & Order Valuation'}
            </h4>
            <p className="text-xs text-[#5A6B5C] mt-0.5">
              {lang === 'vi'
                ? 'Áp dụng công thức trên sheet “Trích giá”: USD/crt = USD/pc × pcs/crt; USD/box = USD/crt × 24; USD/crt of 6 boxes = USD/box × 6.'
                : 'Uses sheet formula: USD/crt = USD/pc × pcs/crt; USD/box = USD/crt × 24; USD/crt of 6 boxes = USD/box × 6.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172318] mb-1">
                {lang === 'vi' ? 'Sản phẩm' : 'Product'}
              </label>
              <select
                value={active}
                onChange={(e) => setActive(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name} ({p.net}g)
                  </option>
                ))}
              </select>
            </div>
            <NumberField
              label={lang === 'vi' ? 'Số lượng đặt (túi)' : 'Order Quantity (bags)'}
              value={quantity}
              onChange={setQuantity}
            />
            <NumberField
              label={lang === 'vi' ? 'Phí vận chuyển ước tính (VND)' : 'Est. Shipping (VND)'}
              value={shipping}
              onChange={setShipping}
            />
            <NumberField
              label={lang === 'vi' ? 'Số pcs / carton' : 'Pcs / Carton'}
              value={selected.pcsPerCarton}
              onChange={(v) => setProduct(selected.id, 'pcsPerCarton', v)}
            />
            <NumberField
              label={lang === 'vi' ? 'Lợi nhuận trước thuế (%)' : 'Pre-tax Profit (%)'}
              value={selected.profitPct}
              onChange={(v) => setProduct(selected.id, 'profitPct', v)}
              step={0.1}
              suffix="%"
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
              <div className="text-[11px] text-[#5A6B5C]">Price USD/pc</div>
              <div className="text-lg font-bold font-mono-num text-[#172318] mt-0.5">
                ${decimal(result.sellUsd, 4)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#EEF6E2] border border-[#8DBF45]/50">
              <div className="text-[11px] text-[#315C32] font-semibold">Price USD/crt</div>
              <div className="text-lg font-bold font-mono-num text-[#315C32] mt-0.5">
                ${decimal(quote.crt, 2)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
              <div className="text-[11px] text-[#5A6B5C]">Price USD/box (×24)</div>
              <div className="text-lg font-bold font-mono-num text-[#172318] mt-0.5">
                ${decimal(quote.box, 2)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
              <div className="text-[11px] text-[#5A6B5C]">Price USD/crt of 6 boxes</div>
              <div className="text-lg font-bold font-mono-num text-[#172318] mt-0.5">
                ${decimal(quote.six, 2)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#315C32] text-white">
              <div className="text-[11px] text-[#C8E89A]">
                {lang === 'vi' ? 'Giá trị tiền gốc (USD)' : 'Base Order Value (USD)'}
              </div>
              <div className="text-lg font-bold font-mono-num mt-0.5">
                ${decimal(quote.box * quantity, 2)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
              <div className="text-[11px] text-[#5A6B5C]">
                {lang === 'vi' ? 'Giá trị đơn tiếp theo (USD)' : 'Follow-up Order Value (USD)'}
              </div>
              <div className="text-lg font-bold font-mono-num text-[#172318] mt-0.5">
                ${decimal(quote.six * quantity, 2)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
              <div className="text-[11px] text-[#5A6B5C]">
                {lang === 'vi' ? 'Phí vận chuyển ước tính' : 'Est. Shipping'}
              </div>
              <div className="text-lg font-bold font-mono-num text-[#172318] mt-0.5">
                {money(shipping)} đ
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
              <div className="text-[11px] text-[#5A6B5C]">
                {lang === 'vi' ? '% phí vận chuyển / giá trị đơn' : 'Shipping % of Order Value'}
              </div>
              <div className="text-lg font-bold font-mono-num text-[#172318] mt-0.5">
                {decimal(quote.box * quantity > 0 ? (shipping / (quote.box * quantity)) * 100 : 0)}%
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E2E6DF] space-y-3">
            <div className="text-xs font-bold text-[#315C32]">
              {lang === 'vi' ? 'Thông tin báo giá' : 'Quotation Text Builder'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Quy cách đóng gói' : 'Packing Spec'}
                </label>
                <input
                  type="text"
                  value={packing}
                  onChange={(e) => setPacking(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Tên sản phẩm' : 'Product Name'}
                </label>
                <input
                  type="text"
                  value={selected.name}
                  onChange={(e) => setProduct(selected.id, 'name', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const text = `QUOTATION - ATEX FRANCE\n${selected.name}\nNet: ${selected.net}g\nPacking: ${packing}\nPrice: $${decimal(
                    result.sellUsd,
                    4,
                  )}/pc\nQuantity: ${quantity} bags\nEstimated shipping: ${money(
                    shipping,
                  )} VND\nExchange rate: ${money(settings.rate)} VND/USD`;
                  navigator.clipboard?.writeText(text);
                  setCopiedNotice(true);
                  setTimeout(() => setCopiedNotice(false), 3000);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] cursor-pointer"
              >
                {copiedNotice ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedNotice
                    ? lang === 'vi'
                      ? 'Đã sao chép nội dung báo giá!'
                      : 'Quotation copied!'
                    : lang === 'vi'
                    ? 'Sao chép nội dung báo giá'
                    : 'Copy Quotation Text'}
                </span>
              </button>
              {onSendToSales && (
                <button
                  type="button"
                  onClick={() => {
                    const qtyKg = Math.max(1, (quantity * selected.net) / 1000);
                    pushInHouseToSales(
                      selected,
                      'USD',
                      qtyKg,
                      `Đóng gói: ${packing} · ${quantity} túi (${qtyKg.toFixed(1)} kg) · Ship dự kiến: ${money(shipping)} đ`,
                    );
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#315C32] bg-[#EEF6E2] text-[#315C32] hover:bg-[#315C32] hover:text-white text-xs font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'vi' ? 'Tạo phiếu báo giá Sales (USD)' : 'Create Sales Quote (USD)'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: SETTINGS & ZIP BAG CALCULATOR */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-8 bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-5">
            <div>
              <h4 className="font-display text-base font-bold text-[#172318]">
                {lang === 'vi'
                  ? 'Thông số đầu vào – sheet “Thông số”'
                  : 'Input Parameters – Parameters Sheet'}
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <NumberField
                label={lang === 'vi' ? 'Tỷ giá (VND/USD)' : 'FX Rate (VND/USD)'}
                value={settings.rate}
                onChange={(v) => setParam('rate', v)}
              />
              <NumberField
                label="VAT (%)"
                value={settings.vat}
                onChange={(v) => setParam('vat', v)}
                suffix="%"
                step={0.1}
              />
              <NumberField
                label={lang === 'vi' ? 'Hàm hồi quy b' : 'Regression b'}
                value={settings.b}
                onChange={(v) => setParam('b', v)}
                step={0.000001}
              />
              <NumberField
                label={lang === 'vi' ? 'Hàm hồi quy c' : 'Regression c'}
                value={settings.c}
                onChange={(v) => setParam('c', v)}
                step={0.000001}
              />
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                {lang === 'vi'
                  ? 'Hàm sai số đóng gói trong file: y = c × x^b. Giá trị ban đầu: b = -0,4038092893; c = 19,5202538268. Sai số (%) được tính theo net yêu cầu (g).'
                  : 'Packing tolerance power function: y = c × x^b. Default: b = -0.4038092893; c = 19.5202538268 based on target net weight (g).'}
              </span>
            </div>

            <div className="pt-4 border-t border-[#E2E6DF] space-y-3">
              <div className="text-xs font-bold text-[#315C32]">
                {lang === 'vi'
                  ? 'Chi phí bao bì – túi nhựa trong có ZIP'
                  : 'Packaging Cost – Clear ZIP Plastic Bags'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <NumberField
                  label={lang === 'vi' ? 'Giá túi (VND/kg)' : 'Bag Price (VND/kg)'}
                  value={settings.bagPriceKg}
                  onChange={(v) => setParam('bagPriceKg', v)}
                />
                <NumberField
                  label={lang === 'vi' ? 'Hao hụt (%)' : 'Waste (%)'}
                  value={settings.bagWastePct}
                  onChange={(v) => setParam('bagWastePct', v)}
                  suffix="%"
                />
                <NumberField
                  label={lang === 'vi' ? 'Số túi / kg' : 'Bags / kg'}
                  value={settings.bagsPerKg}
                  onChange={(v) => setParam('bagsPerKg', v)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                  <div className="text-[11px] text-[#5A6B5C]">
                    {lang === 'vi' ? 'Giá sau VAT' : 'Price Incl. VAT'}
                  </div>
                  <div className="text-base font-bold font-mono-num text-[#172318] mt-0.5">
                    {money(settings.bagPriceKg * (1 + settings.vat / 100))} đ/kg
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E6DF]">
                  <div className="text-[11px] text-[#5A6B5C]">
                    {lang === 'vi' ? 'Giá sử dụng sau hao hụt' : 'Cost After Waste'}
                  </div>
                  <div className="text-base font-bold font-mono-num text-[#172318] mt-0.5">
                    {money(
                      settings.bagPriceKg *
                        (1 + settings.vat / 100) *
                        (1 + settings.bagWastePct / 100),
                    )}{' '}
                    đ/kg
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#EEF6E2] border border-[#8DBF45]/50">
                  <div className="text-[11px] text-[#315C32] font-semibold">
                    {lang === 'vi' ? 'Giá VND / túi' : 'Unit Cost VND / Bag'}
                  </div>
                  <div className="text-base font-bold font-mono-num text-[#315C32] mt-0.5">
                    {money(
                      (settings.bagPriceKg *
                        (1 + settings.vat / 100) *
                        (1 + settings.bagWastePct / 100)) /
                        Math.max(settings.bagsPerKg, 1),
                    )}{' '}
                    đ
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-4 bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-4">
            <h4 className="font-display text-base font-bold text-[#172318]">
              {lang === 'vi' ? 'Thông số gốc đọc từ file' : 'Original Excel Reference'}
            </h4>
            <p className="text-xs text-[#5A6B5C] leading-relaxed">
              {lang === 'vi'
                ? 'Tỷ giá 25.700 VND/USD; ngày cập nhật 16/07/2026; VAT 8%. Bảng sai số có các mức net 30g, 45g, 75g, 100g, 150g, 200g và 500g. Hàm hồi quy dùng b và c nêu bên.'
                : 'Reference FX 25,700 VND/USD; date 16/07/2026; VAT 8%. Tolerance curve fitted across 30g–500g.'}
            </p>
            <p className="text-xs text-[#5A6B5C] leading-relaxed">
              {lang === 'vi'
                ? 'Sheet “Chi phí bao bì, crt, foil”: túi nhựa trong có ZIP giá 82.000 VND/kg; VAT 8%; hao hụt 7%; 105 túi/kg.'
                : 'Packaging sheet: clear ZIP plastic bag 82,000 VND/kg; 8% VAT; 7% waste; 105 bags/kg.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSettings(INITIAL_SETTINGS);
                setStatusMessage(
                  lang === 'vi'
                    ? 'Đã khôi phục thông số gốc Bảng 3.'
                    : 'Restored default Sheet 3 settings.',
                );
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E2E6DF] bg-white text-xs font-semibold text-[#172318] hover:border-[#315C32] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Khôi phục thông số gốc' : 'Reset Settings'}</span>
            </button>
          </section>
        </div>
      )}

      {/* TAB 4: FULL PRICE DIRECTORY */}
      {tab === 'all' && (
        <section className="bg-white border border-[#E2E6DF] rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-base font-bold text-[#172318]">
                {lang === 'vi'
                  ? 'Danh sách giá sản phẩm Bảng 3'
                  : 'Sheet 3 Product Price Directory'}
              </h4>
              <p className="text-xs text-[#5A6B5C] mt-0.5">
                {lang === 'vi'
                  ? `Toàn bộ ${products.length} mặt hàng chế biến & đóng gói lẻ (Atex France / Fruit bars).`
                  : `All ${products.length} processed & retail-packed SKUs.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5A6B5C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={lang === 'vi' ? 'Tìm sản phẩm...' : 'Search product...'}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32] w-48"
                />
              </div>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Xuất CSV' : 'Export CSV'}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E2E6DF] rounded-xl">
            <table className="w-full min-w-[960px] text-xs border-collapse">
              <thead>
                <tr className="bg-[#EEF6E2]/70 text-[#172318] border-b border-[#E2E6DF]">
                  <th className="py-2.5 px-3 text-left font-semibold">Mã</th>
                  <th className="py-2.5 px-3 text-left font-semibold">
                    {lang === 'vi' ? 'Sản phẩm' : 'Product'}
                  </th>
                  <th className="py-2.5 px-3 text-right font-semibold">Net (g)</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Cost SP / túi</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Tổng cost trực tiếp</th>
                  <th className="py-2.5 px-3 text-right font-semibold bg-[#E4F0D1]/70 text-[#244625]">
                    Giá bán VND / túi
                  </th>
                  <th className="py-2.5 px-3 text-right font-semibold bg-[#E4F0D1]/70 text-[#244625]">
                    USD / túi
                  </th>
                  <th className="py-2.5 px-3 text-right font-semibold">VND / kg net</th>
                  <th className="py-2.5 px-3 text-right font-semibold">USD / kg net</th>
                  <th className="py-2.5 px-3 text-right font-semibold">
                    {lang === 'vi' ? 'Thao tác' : 'Action'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6DF]">
                {list.map((p) => {
                  const c = calculate(p, settings);
                  return (
                    <tr key={p.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2 px-3 font-mono-num font-semibold text-[#315C32] whitespace-nowrap">
                        {p.code}
                      </td>
                      <td className="py-2 px-3 text-[#172318]">{p.name}</td>
                      <td className="py-2 px-3 text-right font-mono-num">{p.net}</td>
                      <td className="py-2 px-3 text-right font-mono-num">
                        {money(c.productCost)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num">{money(c.directCost)}</td>
                      <td className="py-2 px-3 text-right font-mono-num font-bold text-[#315C32] bg-[#EEF6E2]/35">
                        {money(c.sellVnd)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num font-bold text-[#244625] bg-[#EEF6E2]/35">
                        ${decimal(c.sellUsd, 4)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num">{money(c.vndKg)}</td>
                      <td className="py-2 px-3 text-right font-mono-num">
                        ${decimal(c.usdKg, 2)}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setActive(p.id);
                              setTab('calc');
                            }}
                            className="px-2.5 py-1 rounded-md border border-[#E2E6DF] bg-white text-xs font-semibold text-[#172318] hover:border-[#315C32] cursor-pointer"
                          >
                            {lang === 'vi' ? 'Sửa' : 'Edit'}
                          </button>
                          {onSendToSales && (
                            <button
                              type="button"
                              title={lang === 'vi' ? 'Lập báo giá Sales' : 'Send to Sales'}
                              onClick={() => pushInHouseToSales(p, 'VND', 100)}
                              className="p-1.5 rounded-md border border-[#315C32]/40 bg-[#EEF6E2] text-[#315C32] hover:bg-[#315C32] hover:text-white cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onSaveProductToFirestore && (
                            <button
                              type="button"
                              disabled={savingId === p.id}
                              title={lang === 'vi' ? 'Lưu bảng tính' : 'Save'}
                              onClick={() => handleSaveToFirestore(p)}
                              className="p-1.5 rounded-md border border-[#E2E6DF] text-[#315C32] hover:bg-[#EEF6E2] disabled:opacity-50 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Saved In-House Sheets in Firestore */}
      {savedInHouseSheets.length > 0 && (
        <section className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E6DF] flex items-center justify-between">
            <span className="text-xs font-bold text-[#172318]">
              {lang === 'vi'
                ? 'Bảng tính tự chế biến đã lưu lên hệ thống'
                : 'Saved In-House Costing Records'}
            </span>
            <span className="text-xs font-mono-num text-[#5A6B5C]">
              {savedInHouseSheets.length}
            </span>
          </div>
          <div className="divide-y divide-[#E2E6DF] max-h-64 overflow-y-auto">
            {savedInHouseSheets.map((s) => (
              <div
                key={s.id}
                className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FAFBF9]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#172318] truncate">{s.title}</div>
                  <div className="text-xs text-[#5A6B5C] font-mono-num">
                    {lang === 'vi' ? 'Giá vốn: ' : 'Cost: '}
                    {formatVnd(s.totalProductionCostVnd, lang)} ·{' '}
                    {lang === 'vi' ? 'Giá bán quy kg: ' : 'Sell/kg: '}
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
                          customerName: '',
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

export interface InHouseFormulaQuoteItem {
  id: string;
  code: string;
  productName: string;
  packagingSpec: string;
  costPerKgVnd: number;
  sellPerKgVnd: number;
  sellPerKgUsd: number;
}

export function getInHouseFormulaItemsFromStorage(): InHouseFormulaQuoteItem[] {
  const state = loadInitialState();
  return state.products.map((p) => {
    const c = calculate(p, state.settings);
    const scalePerKg = 1000 / Math.max(1, p.net);
    return {
      id: p.id,
      code: p.code,
      productName: `${p.name} (${p.net}g)`,
      packagingSpec: `Túi ${p.net}g · ${p.pcsPerCarton} túi/thùng`,
      costPerKgVnd: Math.round(c.directCost * scalePerKg),
      sellPerKgVnd: Math.round(c.vndKg),
      sellPerKgUsd: Number(c.usdKg.toFixed(2)),
    };
  });
}
