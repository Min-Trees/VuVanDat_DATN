import { useState } from 'react';
import { ToastProvider } from '@vdbus/design-system';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { hasPermission, TAB_PERMISSIONS } from './auth/rbac';
import { I18nProvider } from './i18n/i18nContext';
import { LoginForm } from './auth/LoginForm';
import { AppLayout } from './layout/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { OrdersPage } from './pages/OrdersPage';
import { DispatchConsolePage } from './pages/DispatchConsolePage';
import { InvoicesPage } from './pages/InvoicesPage';
import { RegulationsPage } from './pages/RegulationsPage';
import { VetcTollPage } from './pages/VetcTollPage';
import { CustomersPage } from './pages/CustomersPage';
import { VehiclesPage } from './pages/VehiclesPage';
import { DriversPage } from './pages/DriversPage';
import { FleetMapPage } from './pages/FleetMapPage';
import { ColdChainTpmsPage } from './pages/ColdChainTpmsPage';
import { HosDetentionPage } from './pages/HosDetentionPage';
import { AxleLoadPage } from './pages/AxleLoadPage';
import { PnLPage } from './pages/PnLPage';
import { FuelMaintenancePage } from './pages/FuelMaintenancePage';
import { SubscriptionsCopilotPage } from './pages/SubscriptionsCopilotPage';
import { CommercePage } from './pages/CommercePage';
import { OperationsPage } from './pages/OperationsPage';
import { DeliveryPage } from './pages/DeliveryPage';
import { FleetPage } from './pages/FleetPage';
import { DriverManagementPage } from './pages/DriverManagementPage';
import { SafetyPage } from './pages/SafetyPage';
import { PartnersPage } from './pages/PartnersPage';
import { FinancePage } from './pages/FinancePage';
import { AdminSystemPage } from './pages/AdminSystemPage';
import { TripsPage } from './pages/TripsPage';
import { TripDetailPage } from './pages/TripDetailPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { SettingsPage } from './pages/SettingsPage';
import { UsersPage } from './pages/UsersPage';
import { Customer360Workspace } from './pages/Customer360Page';
import { AccountingOperationsPage } from './pages/AccountingOperationsPage';
import { HrOperationsPage } from './pages/HrOperationsPage';

const MainContent = () => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('tripId');
  });

  const handleTabChange = (nextTab: string) => {
    setSelectedTripId(null);
    setCurrentTab(nextTab);
  };

  const openTripDetail = (tripId: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('tripId', tripId);
    window.history.replaceState({}, '', url.toString());
    setSelectedTripId(tripId);
    setCurrentTab('trips');
  };

  const closeTripDetail = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('tripId');
    window.history.replaceState({}, '', url.toString());
    setSelectedTripId(null);
  };

  const requiredPermission = TAB_PERMISSIONS[currentTab];
  const effectiveTab =
    !requiredPermission || hasPermission(user?.role, requiredPermission)
      ? currentTab
      : 'dashboard';

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <span>Đang xác thực thông tin...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginForm />;
  }

  return (
    <AppLayout currentTab={effectiveTab} onTabChange={handleTabChange}>
      {effectiveTab === 'dashboard' && <DashboardPage onNavigate={handleTabChange} />}
      {effectiveTab === 'orders' && <OrdersPage />}
      {effectiveTab === 'dispatch' && <DispatchConsolePage />}
      {effectiveTab === 'operations' && <OperationsPage />}
      {effectiveTab === 'trips' && (
        selectedTripId ? (
          <TripDetailPage tripId={selectedTripId} onBack={closeTripDetail} />
        ) : (
          <TripsPage onOpenTripDetail={openTripDetail} />
        )
      )}
      {effectiveTab === 'delivery' && <DeliveryPage />}
      {effectiveTab === 'commerce' && <CommercePage />}
      {effectiveTab === 'safety' && <SafetyPage />}
      {effectiveTab === 'fleet' && <FleetPage />}
      {effectiveTab === 'driver' && <DriverManagementPage />}
      {effectiveTab === 'partners' && <PartnersPage />}
      {effectiveTab === 'finance' && <FinancePage />}
      {effectiveTab === 'admin' && <AdminSystemPage />}
      {effectiveTab === 'users' && <UsersPage />}
      {effectiveTab === 'audit' && <AuditLogPage />}
      {effectiveTab === 'settings' && <SettingsPage />}
      {effectiveTab === 'fleet-map' && <FleetMapPage />}
      {effectiveTab === 'telematics' && <ColdChainTpmsPage />}
      {effectiveTab === 'hos-detention' && <HosDetentionPage />}
      {effectiveTab === 'axle-load' && <AxleLoadPage />}
      {effectiveTab === 'customers' && <CustomersPage />}
      {effectiveTab === 'customer360' && <Customer360Workspace />}
      {effectiveTab === 'accounting-ops' && <AccountingOperationsPage />}
      {effectiveTab === 'hr-ops' && <HrOperationsPage />}
      {effectiveTab === 'vehicles' && <VehiclesPage />}
      {effectiveTab === 'drivers' && <DriversPage />}
      {effectiveTab === 'invoices' && <InvoicesPage />}
      {effectiveTab === 'pnl' && <PnLPage />}
      {effectiveTab === 'fuel' && <FuelMaintenancePage />}
      {effectiveTab === 'subscriptions' && <SubscriptionsCopilotPage />}
      {effectiveTab === 'regulations' && <RegulationsPage />}
      {effectiveTab === 'vetc' && <VetcTollPage />}
    </AppLayout>
  );
};

export const App = () => {
  return (
    <I18nProvider>
      <AuthProvider>
        <ToastProvider>
          <MainContent />
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  );
};
