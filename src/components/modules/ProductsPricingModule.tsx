import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Star,
  Lock,
  Eye,
  EyeOff,
  Package,
  Calculator,
  Send,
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
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { useApp } from '../../context/AppContext';
import { formatVnd, formatUsd, formatNumber } from '../../i18n';
import {
  FIELD_LIMITS,
  STUDIO_IMAGE_PRESETS,
  type CostingSheet,
  type DriedProduct,
  type ProductInternalPrice,
} from '../../types';
import type { CostingDraftInput } from './CostingModule';
import type { SalesQuoteDraftInput } from './SalesModule';

interface ProductsPricingModuleProps {
  onSendToCosting?: (draft: CostingDraftInput) => void;
  onSendToSales?: (draft: SalesQuoteDraftInput) => void;
}

export const ProductsPricingModule: React.FC<ProductsPricingModuleProps> = ({
  onSendToCosting,
  onSendToSales,
}) => {
  const { lang, t, firebaseUser, isAdmin, hasPermission } = useApp();
  const [subTab, setSubTab] = useState<'catalog' | 'internal_pricing'>('catalog');
  const [products, setProducts] = useState<DriedProduct[]>([]);
  const [internalPrices, setInternalPrices] = useState<Record<string, ProductInternalPrice>>({});
  const [costingSheets, setCostingSheets] = useState<CostingSheet[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [revealPrices, setRevealPrices] = useState(false);

  // Product Catalog Modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<DriedProduct | null>(null);
  const [name, setName] = useState('');
  const [fruitGroup, setFruitGroup] = useState('');
  const [flavor, setFlavor] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [detailedDescription, setDetailedDescription] = useState('');
  const [ingredients, setIngredients] = useState(''); // Must default to empty!
  const [packagingSpec, setPackagingSpec] = useState('');
  const [storageInstruction, setStorageInstruction] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [savingProd, setSavingProd] = useState(false);

  // Confidential Internal Price Modal
  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [pricingTarget, setPricingTarget] = useState<DriedProduct | null>(null);
  const [costPriceVnd, setCostPriceVnd] = useState('');
  const [wholesaleTier1Vnd, setWholesaleTier1Vnd] = useState('');
  const [wholesaleTier2Vnd, setWholesaleTier2Vnd] = useState('');
  const [exportFobUsd, setExportFobUsd] = useState('');
  const [retailSuggestedVnd, setRetailSuggestedVnd] = useState('');
  const [moqKg, setMoqKg] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [pricingNotes, setPricingNotes] = useState('');
  const [savingPrice, setSavingPrice] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prodSnap, priceSnap, sheetSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), orderBy('updatedAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'product_internal_prices'), limit(200))),
        getDocs(query(collection(db, 'costing_sheets'), orderBy('updatedAt', 'desc'), limit(100))),
      ]);
      setProducts(prodSnap.docs.map((d) => ({ ...(d.data() as Omit<DriedProduct, 'id'>), id: d.id })));
      const priceMap: Record<string, ProductInternalPrice> = {};
      priceSnap.docs.forEach((d) => {
        const data = d.data() as ProductInternalPrice;
        priceMap[d.id] = data;
      });
      setInternalPrices(priceMap);
      setCostingSheets(sheetSnap.docs.map((d) => ({ ...(d.data() as Omit<CostingSheet, 'id'>), id: d.id })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'products');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const fruitGroups = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.fruitGroup && set.add(p.fruitGroup));
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (groupFilter !== 'all' && p.fruitGroup !== groupFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.fruitGroup} ${p.flavor} ${p.shortDescription}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, searchTerm, groupFilter]);

  const openProductModal = (prod?: DriedProduct) => {
    if (prod) {
      setEditingProd(prod);
      setName(prod.name);
      setFruitGroup(prod.fruitGroup);
      setFlavor(prod.flavor);
      setShortDescription(prod.shortDescription);
      setDetailedDescription(prod.detailedDescription);
      setIngredients(prod.ingredients || '');
      setPackagingSpec(prod.packagingSpec);
      setStorageInstruction(prod.storageInstruction);
      setImageUrl(prod.imageUrl);
      setIsFeatured(prod.isFeatured);
    } else {
      setEditingProd(null);
      setName('');
      setFruitGroup('');
      setFlavor('');
      setShortDescription('');
      setDetailedDescription('');
      setIngredients(''); // Explicitly blank by default!
      setPackagingSpec('');
      setStorageInstruction('');
      setImageUrl(STUDIO_IMAGE_PRESETS[0].url);
      setIsFeatured(false);
    }
    setProdModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingProd(true);
    try {
      const payload = {
        name: name.trim().slice(0, FIELD_LIMITS.name),
        fruitGroup: fruitGroup.trim().slice(0, 80),
        flavor: flavor.trim().slice(0, 120),
        shortDescription: shortDescription.trim().slice(0, FIELD_LIMITS.shortDesc),
        detailedDescription: detailedDescription.trim().slice(0, FIELD_LIMITS.detailedDesc),
        ingredients: ingredients.trim().slice(0, FIELD_LIMITS.ingredients),
        packagingSpec: packagingSpec.trim().slice(0, FIELD_LIMITS.packagingSpec),
        storageInstruction: storageInstruction.trim().slice(0, FIELD_LIMITS.storageInstruction),
        imageUrl: imageUrl.trim().slice(0, FIELD_LIMITS.imageUrl),
        isFeatured,
        updatedAt: serverTimestamp(),
      };

      if (editingProd) {
        await updateDoc(doc(db, 'products', editingProd.id), payload);
      } else {
        await addDoc(collection(db, 'products'), {
          ...payload,
          createdAt: serverTimestamp(),
          createdBy: firebaseUser.uid,
        });
      }
      setProdModalOpen(false);
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, editingProd ? OperationType.UPDATE : OperationType.CREATE, 'products');
    } finally {
      setSavingProd(false);
    }
  };

  const handleDeleteProduct = async (prod: DriedProduct) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'products', prod.id));
      if (internalPrices[prod.id]) {
        batch.delete(doc(db, 'product_internal_prices', prod.id));
      }
      await batch.commit();
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${prod.id}`);
    }
  };

  const openPriceModal = (prod: DriedProduct) => {
    const existing = internalPrices[prod.id];
    setPricingTarget(prod);
    setCostPriceVnd(existing ? String(existing.costPriceVnd) : '');
    setWholesaleTier1Vnd(existing ? String(existing.wholesaleTier1Vnd) : '');
    setWholesaleTier2Vnd(existing ? String(existing.wholesaleTier2Vnd) : '');
    setExportFobUsd(existing ? String(existing.exportFobUsd) : '');
    setRetailSuggestedVnd(existing ? String(existing.retailSuggestedVnd) : '');
    setMoqKg(existing ? String(existing.moqKg) : '50');
    setEffectiveDate(existing?.effectiveDate || new Date().toISOString().slice(0, 10));
    setPricingNotes(existing?.pricingNotes || '');
    setPriceModalOpen(true);
  };

  const handleSaveInternalPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !pricingTarget) return;
    setSavingPrice(true);
    try {
      await setDoc(doc(db, 'product_internal_prices', pricingTarget.id), {
        productId: pricingTarget.id,
        productName: pricingTarget.name.slice(0, FIELD_LIMITS.name),
        costPriceVnd: Math.max(0, Number(costPriceVnd) || 0),
        wholesaleTier1Vnd: Math.max(0, Number(wholesaleTier1Vnd) || 0),
        wholesaleTier2Vnd: Math.max(0, Number(wholesaleTier2Vnd) || 0),
        exportFobUsd: Math.max(0, Number(exportFobUsd) || 0),
        retailSuggestedVnd: Math.max(0, Number(retailSuggestedVnd) || 0),
        moqKg: Math.max(0, Number(moqKg) || 0),
        effectiveDate: effectiveDate.slice(0, 20),
        pricingNotes: pricingNotes.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
        updatedBy: firebaseUser.uid,
      });
      setPriceModalOpen(false);
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `product_internal_prices/${pricingTarget.id}`);
    } finally {
      setSavingPrice(false);
    }
  };

  const applyCostingSheetToPriceForm = (sheetId: string) => {
    const s = costingSheets.find((item) => item.id === sheetId);
    if (!s) return;
    const costVnd = Math.round(s.totalProductionCostVnd);
    const tier1Vnd = Math.round(s.suggestedPreTaxPriceVnd);
    setCostPriceVnd(String(costVnd));
    setWholesaleTier1Vnd(String(tier1Vnd));
    if (!wholesaleTier2Vnd || Number(wholesaleTier2Vnd) === 0) {
      setWholesaleTier2Vnd(String(Math.round(tier1Vnd * 1.08)));
    }
    if (!exportFobUsd || Number(exportFobUsd) === 0) {
      setExportFobUsd((tier1Vnd / 25400).toFixed(2));
    }
    if (!retailSuggestedVnd || Number(retailSuggestedVnd) === 0) {
      setRetailSuggestedVnd(String(Math.round(s.suggestedVatPriceVnd * 1.25)));
    }
  };

  const handleQuickQuoteFromProduct = (p: DriedProduct) => {
    if (!onSendToSales) return;
    const pr = internalPrices[p.id];
    onSendToSales({
      customerName: '',
      contactInfo: '',
      customerType: 'domestic_wholesale',
      currency: 'VND',
      notes: `${lang === 'vi' ? 'Báo giá từ Danh mục sản phẩm' : 'Quote from Product Catalog'}: ${p.name}`,
      items: [
        {
          productId: p.id,
          productName: p.name,
          packagingSpec: p.packagingSpec || '',
          quantityKg: pr?.moqKg && pr.moqKg > 0 ? pr.moqKg : 50,
          unitSellPrice: pr?.wholesaleTier1Vnd || 0,
          unitCostPrice: pr?.costPriceVnd || 0,
        },
      ],
    });
  };

  const handleSeedProducts = async () => {
    if (!firebaseUser || products.length > 0) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      const samples = [
        {
          name: 'Xoài Sấy Dẻo Tự Nhiên',
          fruitGroup: 'Xoài',
          flavor: 'Chua ngọt tự nhiên',
          shortDescription: 'Lát xoài dẻo mềm giữ trọn vị ngọt thanh và hương thơm xoài chín.',
          detailedDescription: 'Sản xuất từ xoài Cát Chu & Cát Hòa Lộc chọn lọc, sấy lạnh tuần hoàn ở nhiệt độ thấp giúp giữ màu vàng óng và độ dẻo tự nhiên.',
          ingredients: '',
          packagingSpec: 'Túi zip 250g / 500g · Thùng 10kg (bulk)',
          storageInstruction: 'Nơi khô ráo, thoáng mát (< 25°C), tránh ánh nắng trực tiếp.',
          imageUrl: STUDIO_IMAGE_PRESETS[0].url,
          isFeatured: true,
          price: { cost: 165000, t1: 215000, t2: 235000, fob: 9.8, retail: 290000, moq: 50 },
        },
        {
          name: 'Thanh Long Đỏ Sấy Dẻo',
          fruitGroup: 'Thanh long',
          flavor: 'Ngọt dịu thanh mát',
          shortDescription: 'Sắc đỏ ruby tự nhiên, lát tròn đều, dẻo thơm giàu chất xơ.',
          detailedDescription: 'Chế biến từ thanh long ruột đỏ Bình Thuận chuẩn VietGAP, không phẩm màu nhân tạo.',
          ingredients: '',
          packagingSpec: 'Túi kraft cửa sổ 200g · Thùng 10kg',
          storageInstruction: 'Đậy kín sau khi mở túi, bảo quản ngăn mát nếu dùng lâu.',
          imageUrl: STUDIO_IMAGE_PRESETS[1].url,
          isFeatured: true,
          price: { cost: 145000, t1: 195000, t2: 215000, fob: 8.9, retail: 265000, moq: 50 },
        },
        {
          name: 'Thơm / Dứa Khoanh Sấy Dẻo',
          fruitGroup: 'Dứa / Thơm',
          flavor: 'Thơm lừng chua thanh',
          shortDescription: 'Khoanh dứa vàng ươm, giữ nguyên lõi mềm và vị nhiệt đới đặc trưng.',
          detailedDescription: 'Tuyển chọn từ vùng nguyên liệu Tân Phước Tiền Giang, sấy kiểm soát độ ẩm 16–18%.',
          ingredients: '',
          packagingSpec: 'Túi 250g / Thùng 10kg',
          storageInstruction: 'Bảo quản nơi thoáng mát, hạn sử dụng 12 tháng.',
          imageUrl: STUDIO_IMAGE_PRESETS[2].url,
          isFeatured: false,
          price: { cost: 135000, t1: 180000, t2: 198000, fob: 8.2, retail: 245000, moq: 50 },
        },
      ];

      for (const s of samples) {
        const pRef = doc(collection(db, 'products'));
        batch.set(pRef, {
          name: s.name,
          fruitGroup: s.fruitGroup,
          flavor: s.flavor,
          shortDescription: s.shortDescription,
          detailedDescription: s.detailedDescription,
          ingredients: s.ingredients,
          packagingSpec: s.packagingSpec,
          storageInstruction: s.storageInstruction,
          imageUrl: s.imageUrl,
          isFeatured: s.isFeatured,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: firebaseUser.uid,
        });
        batch.set(doc(db, 'product_internal_prices', pRef.id), {
          productId: pRef.id,
          productName: s.name,
          costPriceVnd: s.price.cost,
          wholesaleTier1Vnd: s.price.t1,
          wholesaleTier2Vnd: s.price.t2,
          exportFobUsd: s.price.fob,
          retailSuggestedVnd: s.price.retail,
          moqKg: s.price.moq,
          effectiveDate: new Date().toISOString().slice(0, 10),
          pricingNotes: 'Bảng giá chuẩn nội bộ Q4',
          updatedAt: serverTimestamp(),
          updatedBy: firebaseUser.uid,
        });
      }
      await batch.commit();
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#172318]">
            {lang === 'vi' ? 'Quản lý Sản phẩm & Bảng giá nội bộ' : 'Products & Confidential Internal Pricing'}
          </h2>
          <p className="text-sm text-[#5A6B5C] mt-0.5">
            {lang === 'vi'
              ? 'Thông tin sản phẩm trái cây sấy dẻo và bảng giá bán nội bộ tách riêng bảo mật.'
              : 'Manage soft-dried fruit catalog separately from the confidential internal price schedule.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#F1F3EE] rounded-lg border border-[#E2E6DF]">
            <button
              type="button"
              onClick={() => setSubTab('catalog')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'catalog' ? 'bg-white text-[#315C32] shadow-xs' : 'text-[#5A6B5C]'
              }`}
            >
              {lang === 'vi' ? 'Danh mục Sản phẩm' : 'Product Catalog'}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('internal_pricing')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'internal_pricing' ? 'bg-white text-[#315C32] shadow-xs' : 'text-[#5A6B5C]'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>{lang === 'vi' ? 'Bảng giá nội bộ (Bảo mật)' : 'Internal Pricing (Restricted)'}</span>
            </button>
          </div>

          {subTab === 'catalog' && (
            <button
              type="button"
              onClick={() => openProductModal()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addNew}</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Group Filter */}
      <div className="bg-white border border-[#E2E6DF] rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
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
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
          >
            <option value="all">{lang === 'vi' ? 'Tất cả nhóm trái cây' : 'All Fruit Groups'}</option>
            {fruitGroups.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>

        {subTab === 'internal_pricing' && (
          <button
            type="button"
            onClick={() => setRevealPrices((v) => !v)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E2E6DF] bg-[#FAFBF9] text-xs font-semibold text-[#172318] hover:border-[#315C32] cursor-pointer whitespace-nowrap"
          >
            {revealPrices ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>
              {revealPrices
                ? lang === 'vi'
                  ? 'Ẩn giá nội bộ'
                  : 'Mask Prices'
                : lang === 'vi'
                ? 'Hiển thị bảng giá bảo mật'
                : 'Reveal Confidential Prices'}
            </span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-10 text-center text-sm text-[#5A6B5C]">
          {t.loading}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-10 text-center space-y-3">
          <Package className="w-8 h-8 text-[#5A6B5C] mx-auto" />
          <div className="font-display font-bold text-base text-[#172318]">{t.emptyTitle}</div>
          <p className="text-sm text-[#5A6B5C] max-w-md mx-auto">{t.emptyDesc}</p>
          {products.length === 0 && isAdmin && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedProducts}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#315C32] text-[#315C32] text-xs font-semibold hover:bg-[#EEF6E2] cursor-pointer"
            >
              <span>{seeding ? t.seeding : t.seedSampleBtn}</span>
            </button>
          )}
        </div>
      ) : subTab === 'catalog' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProducts.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] bg-[#F1F3EE] relative overflow-hidden">
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#5A6B5C] p-4 text-center">
                      <Package className="w-8 h-8 mb-2" />
                      <span className="text-xs font-medium">{p.name}</span>
                    </div>
                  )}
                </div>

                <div className="p-5 space-y-2.5">
                  <div className="text-xs text-[#5A6B5C] flex items-center justify-between gap-2">
                    <span>
                      {p.fruitGroup}
                      {p.flavor ? ` · ${p.flavor}` : ''}
                    </span>
                    {p.isFeatured && (
                      <span className="inline-flex items-center gap-1 text-[#315C32] font-semibold">
                        <Star className="w-3.5 h-3.5 fill-[#8DBF45] text-[#8DBF45]" />
                        {lang === 'vi' ? 'Nổi bật' : 'Featured'}
                      </span>
                    )}
                  </div>

                  <h3 className="font-display font-bold text-base text-[#172318]">{p.name}</h3>
                  {p.shortDescription && (
                    <p className="text-xs text-[#5A6B5C] leading-relaxed">{p.shortDescription}</p>
                  )}

                  <div className="pt-2 border-t border-[#E2E6DF] space-y-1 text-xs text-[#5A6B5C]">
                    {p.packagingSpec && (
                      <div>
                        <span className="font-semibold text-[#172318]">
                          {lang === 'vi' ? 'Đóng gói: ' : 'Packaging: '}
                        </span>
                        {p.packagingSpec}
                      </div>
                    )}
                    {p.ingredients && (
                      <div>
                        <span className="font-semibold text-[#172318]">
                          {lang === 'vi' ? 'Thành phần: ' : 'Ingredients: '}
                        </span>
                        {p.ingredients}
                      </div>
                    )}
                    {p.storageInstruction && (
                      <div>
                        <span className="font-semibold text-[#172318]">
                          {lang === 'vi' ? 'Bảo quản: ' : 'Storage: '}
                        </span>
                        {p.storageInstruction}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 bg-[#FAFBF9] border-t border-[#E2E6DF] flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openPriceModal(p)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315C32] hover:underline cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Giá nội bộ' : 'Internal Price'}</span>
                  </button>
                  {hasPermission('costing') && onSendToCosting && (
                    <button
                      type="button"
                      onClick={() => onSendToCosting({ productId: p.id, title: p.name })}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#5A6B5C] hover:text-[#315C32] cursor-pointer"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Tính giá thành' : 'Costing'}</span>
                    </button>
                  )}
                  {hasPermission('sales') && onSendToSales && (
                    <button
                      type="button"
                      onClick={() => handleQuickQuoteFromProduct(p)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#315C32] hover:underline cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Báo giá' : 'Quote'}</span>
                    </button>
                  )}
                </div>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openProductModal(p)}
                    className="p-1.5 rounded-lg border border-[#E2E6DF] bg-white text-[#5A6B5C] hover:text-[#315C32] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p)}
                    className="p-1.5 rounded-lg border border-[#E2E6DF] bg-white text-[#5A6B5C] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Confidential Internal Pricing Table */
        <div className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
          <div className="px-6 py-3.5 bg-[#315C32] text-white flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Lock className="w-4 h-4 text-[#8DBF45]" />
              <span>
                {lang === 'vi'
                  ? 'BẢNG GIÁ BÁN NỘI BỘ — TÀI LIỆU LƯU HÀNH NỘI BỘ'
                  : 'CONFIDENTIAL INTERNAL PRICING SCHEDULE — RESTRICTED ACCESS'}
              </span>
            </div>
            <span className="text-white/80 font-mono-num">
              {filteredProducts.length} {lang === 'vi' ? 'sản phẩm' : 'products'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFBF9] border-b border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C]">
                  <th className="py-3 px-5">{lang === 'vi' ? 'Sản phẩm' : 'Product'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Giá vốn / kg' : 'Cost / kg'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Giá sỉ Cấp 1' : 'Wholesale T1'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Giá sỉ Đại lý' : 'Wholesale T2'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Xuất khẩu FOB' : 'Export FOB'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Bán lẻ ĐX' : 'Retail MSRP'}</th>
                  <th className="py-3 px-4 text-right">MOQ</th>
                  <th className="py-3 px-5 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6DF] text-sm">
                {filteredProducts.map((p) => {
                  const pr = internalPrices[p.id];
                  const mask = (val: string) => (revealPrices ? val : '••••••');
                  return (
                    <tr key={p.id} className="hover:bg-[#FAFBF9]/80">
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-[#172318]">{p.name}</div>
                        <div className="text-xs text-[#5A6B5C]">
                          {p.fruitGroup}
                          {pr?.effectiveDate ? ` · ${pr.effectiveDate}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[#5A6B5C] whitespace-nowrap">
                        {pr ? mask(formatVnd(pr.costPriceVnd, lang)) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#315C32] whitespace-nowrap">
                        {pr ? mask(formatVnd(pr.wholesaleTier1Vnd, lang)) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[#172318] whitespace-nowrap">
                        {pr ? mask(formatVnd(pr.wholesaleTier2Vnd, lang)) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[#172318] whitespace-nowrap">
                        {pr ? mask(formatUsd(pr.exportFobUsd)) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[#5A6B5C] whitespace-nowrap">
                        {pr ? mask(formatVnd(pr.retailSuggestedVnd, lang)) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[#172318] whitespace-nowrap">
                        {pr ? `${formatNumber(pr.moqKg)} kg` : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {hasPermission('costing') && onSendToCosting && (
                            <button
                              type="button"
                              title={lang === 'vi' ? 'Tính giá thành cho sản phẩm này' : 'Calculate Cost'}
                              onClick={() => onSendToCosting({ productId: p.id, title: p.name })}
                              className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-[#315C32] hover:bg-[#EEF6E2] cursor-pointer"
                            >
                              <Calculator className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {hasPermission('sales') && onSendToSales && (
                            <button
                              type="button"
                              title={lang === 'vi' ? 'Lập báo giá Sales từ giá này' : 'Create Sales Quote'}
                              onClick={() => handleQuickQuoteFromProduct(p)}
                              className="p-1.5 rounded-lg border border-[#315C32]/40 bg-[#EEF6E2] text-[#315C32] hover:bg-[#315C32] hover:text-white cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openPriceModal(p)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-[#315C32] hover:bg-[#EEF6E2] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t.edit}</span>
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
      )}

      {/* Product Modal */}
      {prodModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <h3 className="font-display text-lg font-bold text-[#172318]">
                {editingProd
                  ? lang === 'vi'
                    ? 'Chỉnh sửa sản phẩm'
                    : 'Edit Dried Fruit Product'
                  : lang === 'vi'
                  ? 'Thêm sản phẩm trái cây sấy mới'
                  : 'Add Soft-Dried Product'}
              </h3>
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="text-xs font-semibold text-[#5A6B5C] cursor-pointer"
              >
                {t.close}
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Tên sản phẩm' : 'Product Name'} *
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
                    {lang === 'vi' ? 'Nhóm trái cây' : 'Fruit Group'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={fruitGroup}
                    onChange={(e) => setFruitGroup(e.target.value)}
                    placeholder="Xoài"
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Hương vị' : 'Flavor'}
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={flavor}
                    onChange={(e) => setFlavor(e.target.value)}
                    placeholder={lang === 'vi' ? 'Chua ngọt tự nhiên / Muối ớt' : 'Natural / Chili Salt'}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Quy cách đóng gói' : 'Packaging Spec'}
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.packagingSpec}
                    value={packagingSpec}
                    onChange={(e) => setPackagingSpec(e.target.value)}
                    placeholder="Túi 250g / Thùng 10kg"
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Mô tả ngắn' : 'Short Description'}
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.shortDesc}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Mô tả chi tiết' : 'Detailed Description'}
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.detailedDesc}
                  value={detailedDescription}
                  onChange={(e) => setDetailedDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#172318]">
                    {lang === 'vi' ? 'Thành phần nguyên liệu' : 'Ingredients'}
                  </label>
                  <span className="text-[11px] text-[#5A6B5C]">
                    {lang === 'vi'
                      ? 'Bỏ trống mặc định — chỉ nhập khi cần'
                      : 'Blank by default — fill only when needed'}
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.ingredients}
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value)}
                  placeholder=""
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Hướng dẫn bảo quản' : 'Storage Instructions'}
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.storageInstruction}
                  value={storageInstruction}
                  onChange={(e) => setStorageInstruction(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#172318]">
                  {lang === 'vi' ? 'Hình ảnh sản phẩm (Chọn ảnh mẫu hoặc dán URL)' : 'Product Image (Preset or URL)'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {STUDIO_IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                        imageUrl === preset.url
                          ? 'border-[#315C32] bg-[#EEF6E2] text-[#315C32]'
                          : 'border-[#E2E6DF] text-[#5A6B5C]'
                      }`}
                    >
                      {lang === 'vi' ? preset.labelVi : preset.labelEn}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.imageUrl}
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="/src/assets/images/..."
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#172318] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="accent-[#315C32]"
                />
                <span>{lang === 'vi' ? 'Đánh dấu sản phẩm nổi bật' : 'Mark as Featured Product'}</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E6DF]">
                <button
                  type="button"
                  onClick={() => setProdModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingProd}
                  className="px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-60 cursor-pointer"
                >
                  {savingProd ? t.loading : editingProd ? t.save : t.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Internal Pricing Modal */}
      {priceModalOpen && pricingTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#315C32]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Bảng giá nội bộ bảo mật' : 'Confidential Internal Pricing'}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#172318] mt-0.5">
                  {pricingTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPriceModalOpen(false)}
                className="text-xs font-semibold text-[#5A6B5C] cursor-pointer"
              >
                {t.close}
              </button>
            </div>

            <form onSubmit={handleSaveInternalPrice} className="space-y-4">
              {costingSheets.length > 0 && (
                <div className="p-3 rounded-xl bg-[#EEF6E2]/60 border border-[#8DBF45]/50 space-y-1.5">
                  <label className="block text-[11px] font-semibold text-[#315C32]">
                    {lang === 'vi'
                      ? 'Liên kết nhanh: Nạp giá vốn & giá bán đề xuất từ Tính giá thành'
                      : 'Quick Import: Pull Cost & Suggested Price from Costing'}
                  </label>
                  <select
                    value=""
                    onChange={(e) => applyCostingSheetToPriceForm(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32] cursor-pointer"
                  >
                    <option value="">
                      {lang === 'vi'
                        ? '-- Chọn bảng tính giá thành đã lưu --'
                        : '-- Select saved costing sheet --'}
                    </option>
                    {costingSheets.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} · Vốn: {formatVnd(s.totalProductionCostVnd, lang)} · Đề xuất:{' '}
                        {formatVnd(s.suggestedPreTaxPriceVnd, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Giá vốn sản xuất (VNĐ/kg)' : 'Production Cost (VND/kg)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={costPriceVnd}
                    onChange={(e) => setCostPriceVnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Giá sỉ Cấp 1 (VNĐ/kg)' : 'Wholesale Tier 1 (VND/kg)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={wholesaleTier1Vnd}
                    onChange={(e) => setWholesaleTier1Vnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Giá sỉ Đại lý (VNĐ/kg)' : 'Wholesale Tier 2 (VND/kg)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={wholesaleTier2Vnd}
                    onChange={(e) => setWholesaleTier2Vnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Giá xuất khẩu FOB (USD/kg)' : 'Export FOB (USD/kg)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={exportFobUsd}
                    onChange={(e) => setExportFobUsd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Bán lẻ đề xuất (VNĐ/kg)' : 'Suggested Retail'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={retailSuggestedVnd}
                    onChange={(e) => setRetailSuggestedVnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">MOQ (kg)</label>
                  <input
                    type="number"
                    min={0}
                    value={moqKg}
                    onChange={(e) => setMoqKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Ngày hiệu lực' : 'Effective Date'}
                  </label>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg font-mono-num focus:outline-none focus:border-[#315C32]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Ghi chú chính sách giá' : 'Pricing Policy Notes'}
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={pricingNotes}
                  onChange={(e) => setPricingNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E6DF]">
                <button
                  type="button"
                  onClick={() => setPriceModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingPrice}
                  className="px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-60 cursor-pointer"
                >
                  {savingPrice ? t.loading : t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
