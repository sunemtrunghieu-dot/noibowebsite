import type { Timestamp } from 'firebase/firestore';

export type Language = 'vi' | 'en';

export type ModulePermission =
  | 'fresh_supply'
  | 'procurement'
  | 'products_pricing'
  | 'costing'
  | 'sales'
  | 'quote_requests'
  | 'company_info';

export const ALL_MODULE_PERMISSIONS: ModulePermission[] = [
  'fresh_supply',
  'procurement',
  'products_pricing',
  'costing',
  'sales',
  'quote_requests',
  'company_info',
];

export type UserRole = 'admin' | 'staff';

export interface GovernanceConfig {
  primaryAdminEmail: string;
  primaryAdminUid: string;
  previousAdminEmail: string;
  updatedAt?: Timestamp;
  updatedBy: string;
}

export interface AdminRecord {
  uid: string;
  email: string;
  displayName: string;
  isPrimary: boolean;
  active: boolean;
  inviteId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StaffAccount {
  uid: string;
  email: string;
  username: string;
  displayName: string;
  authType: 'google' | 'internal';
  role: UserRole;
  permissions: ModulePermission[];
  active: boolean;
  inviteId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy: string;
}

export interface AccountInvite {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  permissions: ModulePermission[];
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy: string;
}

export type SupplierSourceType = 'orchard' | 'cooperative' | 'vietgap_farm' | 'collection_depot';

export interface FreshSupplier {
  id: string;
  name: string;
  sourceType: SupplierSourceType;
  fruitTypes: string[];
  province: string;
  address: string;
  contactPerson: string;
  phone: string;
  expectedPriceVnd: number;
  monthlyCapacityKg: number;
  certification: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy: string;
}

export type QualityGrade = 'A' | 'B' | 'C';
export type PaymentStatus = 'paid' | 'pending';

export interface ProcurementBatch {
  id: string;
  batchCode: string;
  purchaseDate: string;
  fruitType: string;
  supplierId: string;
  supplierName: string;
  phone?: string;
  location?: string;
  weightKg: number;
  unitPriceVnd: number;
  totalAmountVnd: number;
  qualityGrade: QualityGrade;
  qualityNotes: string;
  paymentStatus: PaymentStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy: string;
}

export interface DriedProduct {
  id: string;
  name: string;
  fruitGroup: string;
  flavor: string;
  shortDescription: string;
  detailedDescription: string;
  ingredients: string;
  packagingSpec: string;
  storageInstruction: string;
  imageUrl: string;
  isFeatured: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy: string;
}

export interface ProductInternalPrice {
  productId: string;
  productName: string;
  costPriceVnd: number;
  wholesaleTier1Vnd: number;
  wholesaleTier2Vnd: number;
  exportFobUsd: number;
  retailSuggestedVnd: number;
  moqKg: number;
  effectiveDate: string;
  pricingNotes: string;
  updatedAt?: Timestamp;
  updatedBy: string;
}

export type CostingSourceMode = 'in_house' | 'external_supplier';

export interface CostingSheet {
  id: string;
  title: string;
  productId: string;
  costingSourceMode: CostingSourceMode;
  externalSupplierName: string;
  externalPurchasePriceVnd: number;
  externalInboundFeeVnd: number;
  freshToDriedRatio: number;
  freshFruitPriceVnd: number;
  additivesCostVnd: number;
  packagingCostVnd: number;
  laborCostVnd: number;
  electricityOpsCostVnd: number;
  otherOverheadVnd: number;
  wastePercent: number;
  vatPercent: number;
  citPercent: number;
  targetMarginPercent: number;
  totalProductionCostVnd: number;
  suggestedPreTaxPriceVnd: number;
  suggestedVatPriceVnd: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy: string;
}

export interface SalesQuoteItem {
  productId: string;
  productName: string;
  packagingSpec?: string;
  quantityKg: number;
  unitSellPrice: number;
  unitCostPrice: number;
}

export type SalesQuoteStatus = 'draft' | 'sent' | 'confirmed' | 'cancelled';

export interface SalesQuote {
  id: string;
  quoteNumber: string;
  quoteDate: string;
  validUntil: string;
  customerName: string;
  customerType: 'domestic_wholesale' | 'export';
  contactInfo: string;
  currency: 'VND' | 'USD';
  exchangeRate: number;
  items: SalesQuoteItem[];
  discountAmount: number;
  shippingFee: number;
  totalRevenue: number;
  totalCost: number;
  estimatedProfit: number;
  status: SalesQuoteStatus;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy: string;
}

export type QuoteRequestStatus = 'new' | 'consulting' | 'responded';

export interface QuoteRequest {
  id: string;
  customerName: string;
  companyName: string;
  phone: string;
  zalo: string;
  email: string;
  requestedProducts: string;
  estimatedQuantityKg: number;
  message: string;
  status: QuoteRequestStatus;
  staffNote: string;
  receivedDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  updatedBy: string;
}

export interface CompanyProfile {
  companyName: string;
  companyNameEn: string;
  slogan: string;
  sloganEn: string;
  address: string;
  addressEn: string;
  phone: string;
  zalo: string;
  email: string;
  facebook: string;
  workingHours: string;
  workingHoursEn: string;
  taxCode: string;
  updatedAt?: Timestamp;
  updatedBy: string;
}

export const STUDIO_IMAGE_PRESETS = [
  {
    id: 'mango',
    labelVi: 'Xoài sấy dẻo (Studio)',
    labelEn: 'Soft-Dried Mango (Studio)',
    url: '/src/assets/images/dried_mango_studio_1796786542054.jpg',
  },
  {
    id: 'dragonfruit',
    labelVi: 'Thanh long đỏ sấy dẻo (Studio)',
    labelEn: 'Red Dragon Fruit (Studio)',
    url: '/src/assets/images/dried_dragonfruit_studio_1796786541728.jpg',
  },
  {
    id: 'pineapple',
    labelVi: 'Dứa / Thơm sấy dẻo (Studio)',
    labelEn: 'Soft-Dried Pineapple (Studio)',
    url: '/src/assets/images/dried_pineapple_studio_1796786541089.jpg',
  },
] as const;

export const ORCHARD_BANNER_URL = '/src/assets/images/orchard_harvest_banner_1796786542073.jpg';
export const COMPANY_LOGO_URL = '/assets/aistudio/logo_cty_ac9227a4.jpg';

export const BOOTSTRAP_PRIMARY_ADMIN_EMAIL = 'sunemtrunghieu@gmail.com';
export const INTERNAL_EMAIL_DOMAIN = 'letrungthien.internal';

export const FIELD_LIMITS = {
  email: 150,
  username: 60,
  displayName: 120,
  name: 160,
  province: 80,
  address: 250,
  phone: 30,
  certification: 100,
  notes: 1000,
  batchCode: 50,
  shortDesc: 400,
  detailedDesc: 3000,
  ingredients: 1000,
  packagingSpec: 300,
  storageInstruction: 500,
  imageUrl: 500,
  message: 2000,
  companyName: 200,
  slogan: 300,
  companyAddress: 300,
};
