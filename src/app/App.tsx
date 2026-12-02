import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth } from '../features/auth/authContext';
import { LoginPage } from '../features/auth/LoginPage';
import { ProfilePage } from '../features/auth/ProfilePage';
import { homeForRole } from '../features/auth/model';
import { canAccess } from './navigation';
import { Layout } from './Layout';
import { EmptyState, Skeleton } from '../components/ui';
import { DashboardPage } from '../features/business/DashboardPage';
import { OrdersPage } from '../features/business/OrdersPage';
import { OrderDetailPage } from '../features/business/OrderDetailPage';
import { KitchenPage } from '../features/business/KitchenPage';
import { DeliveryPage } from '../features/business/DeliveryPage';
import { ProductsPage } from '../features/business/ProductsPage';
import { CategoriesPage } from '../features/business/CategoriesPage';
import { AddonsPage } from '../features/business/AddonsPage';
import { BranchesPage } from '../features/business/BranchesPage';
import { EmployeesPage } from '../features/business/EmployeesPage';
import { PaymentsPage } from '../features/business/PaymentsPage';
import { CustomersPage } from '../features/business/CustomersPage';
import { PromosPage } from '../features/business/PromosPage';
import { BonusesPage } from '../features/business/BonusesPage';
import { ReferralsPage } from '../features/business/ReferralsPage';
import { CampaignsPage } from '../features/business/CampaignsPage';
import { SupportPage } from '../features/business/SupportPage';
import { ReportsPage } from '../features/business/ReportsPage';
import { SettingsPage } from '../features/business/SettingsPage';

function Protected() {
  const { session, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) {
    return (
      <div className="session-loading">
        <Skeleton />
      </div>
    );
  }
  if (!session) return <Navigate to="/kirish" replace />;
  if (pathname === '/' && session.role === 'BARISTA') {
    return <Navigate to="/oshxona" replace />;
  }
  if (pathname === '/' && session.role === 'WAITER') {
    return <Navigate to="/yangi-buyurtmalar" replace />;
  }
  if (!canAccess(session.role, pathname)) {
    return <Navigate to="/ruxsat-yoq" replace />;
  }
  return <Outlet />;
}

function MessagePage({ forbidden = false }: { forbidden?: boolean }) {
  const { session } = useAuth();
  return (
    <main className="message-page">
      <EmptyState
        title={forbidden ? "Bu sahifaga ruxsat yo'q" : 'Sahifa topilmadi'}
        description={
          forbidden
            ? "Hisobingizga ruxsat etilgan bo'limlardan foydalaning."
            : 'Manzilni tekshiring yoki bosh sahifaga qayting.'
        }
        icon={<ShieldX size={30} />}
        action={
          <Link
            className="button button-primary"
            to={session ? homeForRole(session.role) : '/kirish'}
          >
            Bosh sahifaga qaytish
          </Link>
        }
      />
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/kirish" element={<LoginPage />} />
      <Route path="/ruxsat-yoq" element={<MessagePage forbidden />} />
      <Route element={<Protected />}>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="buyurtmalar" element={<OrdersPage key="all" />} />
          <Route path="buyurtmalar/:id" element={<OrderDetailPage />} />
          <Route path="yangi-buyurtmalar" element={<OrdersPage key="new" />} />
          <Route path="faol-buyurtmalar" element={<OrdersPage key="active" />} />
          <Route path="oshxona" element={<KitchenPage />} />
          <Route path="mahsulotlar" element={<ProductsPage />} />
          <Route path="kategoriyalar" element={<CategoriesPage />} />
          <Route path="qoshimchalar" element={<AddonsPage />} />
          <Route path="filiallar" element={<BranchesPage />} />
          <Route path="mijozlar" element={<CustomersPage />} />
          <Route path="xodimlar" element={<EmployeesPage />} />
          <Route path="tolovlar" element={<PaymentsPage />} />
          <Route path="yetkazib-berish" element={<DeliveryPage />} />
          <Route path="promo-kodlar" element={<PromosPage />} />
          <Route path="bonuslar" element={<BonusesPage />} />
          <Route path="referral" element={<ReferralsPage />} />
          <Route path="aksiyalar" element={<CampaignsPage />} />
          <Route path="murojaatlar" element={<SupportPage />} />
          <Route path="hisobotlar" element={<ReportsPage />} />
          <Route path="sozlamalar" element={<SettingsPage />} />
          <Route path="profil" element={<ProfilePage />} />
        </Route>
      </Route>
      <Route path="*" element={<MessagePage />} />
    </Routes>
  );
}
