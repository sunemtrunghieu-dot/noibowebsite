import React, { useState, useEffect, useCallback } from 'react';
import { Sprout, Scale } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPLY_PROCUREMENT_META } from '../../i18n';
import type { FreshSupplier } from '../../types';
import { FreshSupplyModule } from './FreshSupplyModule';
import { ProcurementModule } from './ProcurementModule';

type SubTab = 'suppliers' | 'batches';

export const SupplyProcurementModule: React.FC = () => {
  const { lang, hasPermission } = useApp();
  const canSuppliers = hasPermission('fresh_supply');
  const canBatches = hasPermission('procurement');

  const [subTab, setSubTab] = useState<SubTab>(canSuppliers ? 'suppliers' : 'batches');
  const [prefillSupplier, setPrefillSupplier] = useState<FreshSupplier | null>(null);

  useEffect(() => {
    if (subTab === 'suppliers' && !canSuppliers && canBatches) {
      setSubTab('batches');
    } else if (subTab === 'batches' && !canBatches && canSuppliers) {
      setSubTab('suppliers');
    }
  }, [subTab, canSuppliers, canBatches]);

  const handleLogBatchForSupplier = useCallback(
    (supplier: FreshSupplier) => {
      if (!canBatches) return;
      setPrefillSupplier(supplier);
      setSubTab('batches');
    },
    [canBatches]
  );

  const handleConsumePrefill = useCallback(() => {
    setPrefillSupplier(null);
  }, []);

  return (
    <div className="space-y-6">
      {/* Unified Header */}
      <div>
        <h2 className="font-display text-xl font-bold text-[#172318]">
          {SUPPLY_PROCUREMENT_META[lang]}
        </h2>
        <p className="text-sm text-[#5A6B5C] mt-0.5">
          {lang === 'vi' ? SUPPLY_PROCUREMENT_META.descVi : SUPPLY_PROCUREMENT_META.descEn}
        </p>
      </div>

      {/* 2-Tab Switcher */}
      {canSuppliers && canBatches && (
        <div className="bg-white border border-[#E2E6DF] rounded-xl p-2 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#172318] px-1">
            {lang === 'vi' ? 'Chế độ làm việc:' : 'Workspace View:'}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 bg-[#F1F3EE] rounded-xl border border-[#E2E6DF] sm:min-w-[460px]">
            <button
              type="button"
              onClick={() => setSubTab('suppliers')}
              className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'suppliers'
                  ? 'bg-[#315C32] text-white shadow-xs'
                  : 'text-[#5A6B5C] hover:text-[#172318]'
              }`}
            >
              <Sprout className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'vi' ? '1. Danh bạ nguồn hàng & Nhà vườn' : '1. Supply Sources & Orchards'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('batches')}
              className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'batches'
                  ? 'bg-[#315C32] text-white shadow-xs'
                  : 'text-[#5A6B5C] hover:text-[#172318]'
              }`}
            >
              <Scale className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'vi' ? '2. Nhật ký lô thu mua' : '2. Procurement Batch Log'}
              </span>
            </button>
          </div>
        </div>
      )}

      {subTab === 'suppliers' && canSuppliers ? (
        <FreshSupplyModule
          embedded
          onLogBatchForSupplier={canBatches ? handleLogBatchForSupplier : undefined}
        />
      ) : canBatches ? (
        <ProcurementModule
          embedded
          prefillSupplier={prefillSupplier}
          onConsumePrefill={handleConsumePrefill}
        />
      ) : null}
    </div>
  );
};
