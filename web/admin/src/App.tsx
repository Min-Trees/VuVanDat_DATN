import { useState } from 'react';
import { ToastProvider } from '@vdbus/design-system';
import { AuthProvider, useAuth } from './auth/AuthContext';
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
import { AuditLogPage } from './pages/AuditLogPage';
import { SettingsPage } from './pages/SettingsPage';
import { UsersPage } from './pages/UsersPage';

const MainContent = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [currentTab, setCurrentTab] = useState('dashboard');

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
    <AppLayout currentTab={currentTab} onTabChange={setCurrentTab}>
      {currentTab === 'dashboard' && <DashboardPage />}
      {currentTab === 'orders' && <OrdersPage />}
      {currentTab === 'dispatch' && <DispatchConsolePage />}
      {currentTab === 'operations' && <OperationsPage />}
      {currentTab === 'trips' && <TripsPage />}
      {currentTab === 'delivery' && <DeliveryPage />}
      {currentTab === 'commerce' && <CommercePage />}
      {currentTab === 'safety' && <SafetyPage />}
      {currentTab === 'fleet' && <FleetPage />}
      {currentTab === 'driver' && <DriverManagementPage />}
      {currentTab === 'partners' && <PartnersPage />}
      {currentTab === 'finance' && <FinancePage />}
      {currentTab === 'admin' && <AdminSystemPage />}
      {currentTab === 'users' && <UsersPage />}
      {currentTab === 'audit' && <AuditLogPage />}
      {currentTab === 'settings' && <SettingsPage />}
      {currentTab === 'fleet-map' && <FleetMapPage />}
      {currentTab === 'telematics' && <ColdChainTpmsPage />}
      {currentTab === 'hos-detention' && <HosDetentionPage />}
      {currentTab === 'axle-load' && <AxleLoadPage />}
      {currentTab === 'customers' && <CustomersPage />}
      {currentTab === 'vehicles' && <VehiclesPage />}
      {currentTab === 'drivers' && <DriversPage />}
      {currentTab === 'invoices' && <InvoicesPage />}
      {currentTab === 'pnl' && <PnLPage />}
      {currentTab === 'fuel' && <FuelMaintenancePage />}
      {currentTab === 'subscriptions' && <SubscriptionsCopilotPage />}
      {currentTab === 'regulations' && <RegulationsPage />}
      {currentTab === 'vetc' && <VetcTollPage />}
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
