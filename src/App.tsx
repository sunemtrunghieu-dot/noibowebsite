/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { UnauthorizedView } from './components/UnauthorizedView';
import { LayoutShell, PORTAL_NAV_ORDER, type ActiveTab, type PortalModuleKey } from './components/LayoutShell';
import { SupplyProcurementModule } from './components/modules/SupplyProcurementModule';
import { ProductsPricingModule } from './components/modules/ProductsPricingModule';
import { CostingModule, type CostingDraftInput } from './components/modules/CostingModule';
import { SalesModule, type SalesQuoteDraftInput } from './components/modules/SalesModule';
import { QuoteRequestsModule } from './components/modules/QuoteRequestsModule';
import { CompanyInfoModule } from './components/modules/CompanyInfoModule';
import { AccountManagementModule } from './components/modules/AccountManagementModule';
import { PortalHomeView } from './components/PortalHomeView';
import { COMPANY_LOGO_URL, type QuoteRequest } from './types';

const PortalGate: React.FC = () => {
  const { authReady, firebaseUser, unauthorized, isAdmin, hasPermission, t } = useApp();
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [salesDraft, setSalesDraft] = useState<SalesQuoteDraftInput | null>(null);
  const [costingDraft, setCostingDraft] = useState<CostingDraftInput | null>(null);

  // Land on the module picker screen whenever a user signs in
  useEffect(() => {
    if (firebaseUser?.uid) {
      setActiveTab('home');
    }
  }, [firebaseUser?.uid]);

  // Ensure activeTab always lands on a module the user is permitted to access
  useEffect(() => {
    if (!authReady || !firebaseUser || unauthorized) return;
    if (activeTab === 'home') return;
    const canView = (key: PortalModuleKey) =>
      key === 'supply_procurement'
        ? hasPermission('fresh_supply') || hasPermission('procurement')
        : hasPermission(key);

    if (activeTab === 'accounts') {
      if (!isAdmin) {
        const firstPerm = PORTAL_NAV_ORDER.find(canView);
        if (firstPerm) setActiveTab(firstPerm);
      }
      return;
    }
    if (!canView(activeTab)) {
      const firstPerm = PORTAL_NAV_ORDER.find(canView);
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
          <img
            src={COMPANY_LOGO_URL}
            alt="Công ty TNHH Lê Trung Thiên"
            className="w-12 h-12 rounded-full object-cover bg-white shadow-xs"
          />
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
      estimatedQuantityKg: req.estimatedQuantityKg || undefined,
      requestedProductsHint: req.requestedProducts || undefined,
    });
    setActiveTab('sales');
  };

  const renderModule = () => {
    if (activeTab === 'home') return <PortalHomeView onSelectTab={setActiveTab} />;
    if (activeTab === 'accounts' && isAdmin) return <AccountManagementModule />;
    if (
      activeTab === 'supply_procurement' &&
      (hasPermission('fresh_supply') || hasPermission('procurement'))
    ) {
      return <SupplyProcurementModule />;
    }
    if (activeTab === 'products_pricing' && hasPermission('products_pricing')) {
      return (
        <ProductsPricingModule
          onSendToCosting={(draft) => {
            setCostingDraft(draft);
            setActiveTab('costing');
          }}
          onSendToSales={(draft) => {
            setSalesDraft(draft);
            setActiveTab('sales');
          }}
        />
      );
    }
    if (activeTab === 'costing' && hasPermission('costing')) {
      return (
        <CostingModule
          initialProductDraft={costingDraft}
          onConsumeProductDraft={() => setCostingDraft(null)}
          onSendToSales={(draft) => {
            setSalesDraft(draft);
            setActiveTab('sales');
          }}
        />
      );
    }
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
