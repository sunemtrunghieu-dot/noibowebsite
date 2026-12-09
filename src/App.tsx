/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { UnauthorizedView } from './components/UnauthorizedView';
import { LayoutShell, type ActiveTab } from './components/LayoutShell';
import { FreshSupplyModule } from './components/modules/FreshSupplyModule';
import { ProcurementModule } from './components/modules/ProcurementModule';
import { ProductsPricingModule } from './components/modules/ProductsPricingModule';
import { CostingModule } from './components/modules/CostingModule';
import { SalesModule, type SalesQuoteDraftInput } from './components/modules/SalesModule';
import { QuoteRequestsModule } from './components/modules/QuoteRequestsModule';
import { CompanyInfoModule } from './components/modules/CompanyInfoModule';
import { AccountManagementModule } from './components/modules/AccountManagementModule';
import { ALL_MODULE_PERMISSIONS, type QuoteRequest } from './types';

const PortalGate: React.FC = () => {
  const { authReady, firebaseUser, unauthorized, isAdmin, hasPermission, t } = useApp();
  const [activeTab, setActiveTab] = useState<ActiveTab>('fresh_supply');
  const [salesDraft, setSalesDraft] = useState<SalesQuoteDraftInput | null>(null);

  // Ensure activeTab always lands on a module the user is permitted to access
  useEffect(() => {
    if (!authReady || !firebaseUser || unauthorized) return;
    if (activeTab === 'accounts') {
      if (!isAdmin) {
        const firstPerm = ALL_MODULE_PERMISSIONS.find((p) => hasPermission(p));
        if (firstPerm) setActiveTab(firstPerm);
      }
      return;
    }
    if (!hasPermission(activeTab)) {
      const firstPerm = ALL_MODULE_PERMISSIONS.find((p) => hasPermission(p));
      if (firstPerm) {
        setActiveTab(firstPerm);
      } else if (isAdmin) {
        setActiveTab('accounts');
      }
    }
  }, [authReady, firebaseUser, unauthorized, activeTab, isAdmin, hasPermission]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8F5] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#315C32] text-[#8DBF45] flex items-center justify-center font-display font-extrabold text-lg">
            LT
          </div>
          <div className="text-sm font-medium text-[#5A6B5C]">{t.loading}</div>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginView />;
  }

  if (unauthorized) {
    return <UnauthorizedView />;
  }

  const handleConvertRequestToQuote = (req: QuoteRequest) => {
    const contactParts = [req.phone, req.zalo ? `Zalo: ${req.zalo}` : '', req.email].filter(Boolean);
    setSalesDraft({
      customerName: req.companyName ? `${req.customerName} (${req.companyName})` : req.customerName,
      contactInfo: contactParts.join(' · '),
      notes: `${req.requestedProducts}${req.estimatedQuantityKg ? ` (~${req.estimatedQuantityKg} kg)` : ''}. ${req.message}`.trim(),
    });
    setActiveTab('sales');
  };

  const renderModule = () => {
    if (activeTab === 'accounts' && isAdmin) return <AccountManagementModule />;
    if (activeTab === 'fresh_supply' && hasPermission('fresh_supply')) return <FreshSupplyModule />;
    if (activeTab === 'procurement' && hasPermission('procurement')) return <ProcurementModule />;
    if (activeTab === 'products_pricing' && hasPermission('products_pricing')) return <ProductsPricingModule />;
    if (activeTab === 'costing' && hasPermission('costing')) return <CostingModule />;
    if (activeTab === 'sales' && hasPermission('sales')) {
      return <SalesModule initialDraft={salesDraft} onConsumeDraft={() => setSalesDraft(null)} />;
    }
    if (activeTab === 'quote_requests' && hasPermission('quote_requests')) {
      return <QuoteRequestsModule onConvertToSalesQuote={handleConvertRequestToQuote} />;
    }
    if (activeTab === 'company_info' && hasPermission('company_info')) return <CompanyInfoModule />;

    return (
      <div className="bg-white border border-[#E2E6DF] rounded-xl p-10 text-center text-sm text-[#5A6B5C]">
        {t.noAccessTitle}
      </div>
    );
  };

  return (
    <LayoutShell activeTab={activeTab} onSelectTab={setActiveTab}>
      {renderModule()}
    </LayoutShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <PortalGate />
      </AppProvider>
    </ErrorBoundary>
  );
}
