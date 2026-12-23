import { lazy, Suspense } from 'react';
import { SHOW_DEV_SIMULATION } from '@/config/devFlags';
import RootLayout from '@/layouts/RootLayout';
import StandaloneLayout from '@/layouts/StandaloneLayout';
import HomePage from '@/pages/home/HomePage';
import NotFoundPage from '@/pages/NotFoundPage';
import RouteErrorPage from '@/pages/RouteErrorPage';
import ServicesPage from '@/pages/services/ServicesPage';
import MapPage from '@/pages/map/MapPage';
import AboutPage from '@/pages/about/AboutPage';
import ProviderDetailPage from '@/pages/providers/ProviderDetailPage';
import BookingPage from '@/pages/booking/BookingPage';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import CheckEmailPage from '@/pages/auth/CheckEmailPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import ResetPasswordSuccessPage from '@/pages/auth/ResetPasswordSuccessPage';
import ChangeInitialPasswordPage from '@/pages/auth/ChangeInitialPasswordPage';
import RegisterSuccessPage from '@/pages/auth/RegisterSuccessPage';
import CustomerBookingsPage from '@/pages/customer/CustomerBookingsPage';
import BookingDetailPage from '@/pages/customer/BookingDetailPage';
import PaymentStatusPage from '@/pages/customer/PaymentStatusPage';
import BookingChatPage from '@/pages/customer/BookingChatPage';
import ProfilePage from '@/pages/account/ProfilePage';
import ProviderDashboardPage from '@/pages/provider/ProviderDashboardPage';
import ProviderChatPage from '@/pages/provider/ProviderChatPage';
import ProviderEarningsPage from '@/pages/provider/earnings/ProviderEarningsPage';
import AdminLayout from '@/pages/admin/AdminLayout';
import AdminDashboardPage from '@/pages/admin/AdminDashboardPage';
import VerificationPage from '@/pages/admin/VerificationPage';
import UsersPage from '@/pages/admin/UsersPage';
import CategoriesPage from '@/pages/admin/CategoriesPage';
import ReviewsPage from '@/pages/admin/ReviewsPage';
import OrdersPage from '@/pages/admin/OrdersPage';
import AuditLogPage from '@/pages/admin/AuditLogPage';
import SettingsLayout from '@/pages/admin/settings/SettingsLayout';
import ProfileSettings from '@/pages/admin/settings/ProfileSettings';
import SecuritySettings from '@/pages/admin/settings/SecuritySettings';
import NotificationSettings from '@/pages/admin/settings/NotificationSettings';
import PlatformInfoSettings from '@/pages/admin/settings/PlatformInfoSettings';
import SystemRulesSettings from '@/pages/admin/settings/SystemRulesSettings';
import PengelolaLayout from '@/pages/pengelola/PengelolaLayout';
import OverviewPage from '@/pages/pengelola/OverviewPage';
import AlumniPage from '@/pages/pengelola/AlumniPage';
import AlumniDetailPage from '@/pages/pengelola/AlumniDetailPage';
import PengelolaServicesPage from '@/pages/pengelola/ServicesPage';
import PengelolaOrdersPage from '@/pages/pengelola/PengelolaOrdersPage';
import RegionsPage from '@/pages/pengelola/RegionsPage';
import PengelolaVerificationPage from '@/pages/pengelola/PengelolaVerificationPage';
import ReportsPage from '@/pages/pengelola/ReportsPage';
import { ServiceTabs } from '@/pages/pengelola/PengelolaParts';
import RequireAuth from './RequireAuth';
import RequirePasswordChange from './RequirePasswordChange';
import BlockProviderRole from './BlockProviderRole';
import { PATHS } from './paths';

const DevSimulationPage = SHOW_DEV_SIMULATION
  ? lazy(() => import('@/pages/dev/DevSimulationPage'))
  : null;

const CHAT_ERROR_COPY = {
  title: 'Chat belum bisa ditampilkan',
  message: 'Terjadi kendala saat membuka chat ini. Pesan yang sudah terkirim tetap tersimpan.',
};
const CUSTOMER_CHAT_ERROR = (
  <RouteErrorPage
    {...CHAT_ERROR_COPY}
    backTo={PATHS.customerBookings}
    backLabel="Kembali ke Pesanan Saya"
  />
);
const PROVIDER_CHAT_ERROR = (
  <RouteErrorPage
    {...CHAT_ERROR_COPY}
    backTo={PATHS.providerDashboard}
    backLabel="Kembali ke dasbor"
    standalone
  />
);

/**
 * Definisi rute (dipisah dari router agar mudah diuji dengan MemoryRouter).
 * Halaman pelanggan dilindungi <RequireAuth> (Pesan Layanan menjaga sendiri langkah 3–4). Proteksi dashboard penyedia/pengelola
 * menyusul setelah Auth API backend (SP1-03) tersedia.
 */
export const routes = [
  // Halaman layar penuh (tanpa header & footer situs): auth & dashboard.
  {
    element: <StandaloneLayout />,
    errorElement: <RouteErrorPage standalone />,
    children: [
      { path: PATHS.login, element: <LoginPage /> },
      { path: PATHS.register, element: <RegisterPage /> },
      { path: PATHS.registerSuccess, element: <RegisterSuccessPage /> },
      { path: PATHS.forgotPassword, element: <ForgotPasswordPage /> },
      { path: PATHS.forgotPasswordSent, element: <CheckEmailPage /> },
      { path: PATHS.resetPassword, element: <ResetPasswordPage /> },
      { path: PATHS.resetPasswordSuccess, element: <ResetPasswordSuccessPage /> },
      ...(SHOW_DEV_SIMULATION && DevSimulationPage
        ? [
            {
              path: PATHS.devSimulation,
              element: (
                <Suspense
                  fallback={
                    <main id="main-content" tabIndex={-1} aria-busy="true">
                      <h1 className="visually-hidden">Memuat simulasi</h1>
                      <p className="route-checking" role="status">
                        Memuat halaman simulasi…
                      </p>
                    </main>
                  }
                >
                  <DevSimulationPage />
                </Suspense>
              ),
            },
          ]
        : []),
      {
        element: <RequireAuth standalone />,
        children: [{ path: PATHS.changePassword, element: <ChangeInitialPasswordPage /> }],
      },
      {
        element: <RequireAuth allow="provider" standalone />,
        children: [
          {
            element: <RequirePasswordChange />,
            children: [
              { path: PATHS.providerDashboard, element: <ProviderDashboardPage /> },
              { path: PATHS.providerOrders, element: <ProviderDashboardPage view="orders" /> },
              { path: PATHS.providerSchedule, element: <ProviderDashboardPage view="schedule" /> },
              {
                path: PATHS.providerChat,
                element: <ProviderChatPage />,
                errorElement: PROVIDER_CHAT_ERROR,
              },
              {
                path: PATHS.providerChatThread,
                element: <ProviderChatPage />,
                errorElement: PROVIDER_CHAT_ERROR,
              },
              { path: PATHS.providerEarnings, element: <ProviderEarningsPage /> },
            ],
          },
        ],
      },
      {
        element: <RequireAuth allow="admin" standalone />,
        children: [
          {
            element: <RequirePasswordChange />,
            children: [
              {
                path: PATHS.adminDashboard,
                element: <AdminLayout />,
                children: [
                  { index: true, element: <AdminDashboardPage /> },
                  { path: PATHS.adminVerification, element: <VerificationPage /> },
                  { path: PATHS.adminUsers, element: <UsersPage /> },
                  { path: PATHS.adminCategories, element: <CategoriesPage /> },
                  { path: PATHS.adminReviews, element: <ReviewsPage /> },
                  { path: PATHS.adminOrders, element: <OrdersPage /> },
                  { path: PATHS.adminAudit, element: <AuditLogPage /> },
                  {
                    path: PATHS.adminSettings,
                    element: <SettingsLayout />,
                    children: [
                      { index: true, element: <ProfileSettings /> },
                      { path: PATHS.adminSettingsSecurity, element: <SecuritySettings /> },
                      { path: PATHS.adminSettingsNotifications, element: <NotificationSettings /> },
                      { path: PATHS.adminSettingsPlatform, element: <PlatformInfoSettings /> },
                      { path: PATHS.adminSettingsRules, element: <SystemRulesSettings /> },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        element: <RequireAuth allow="admin" standalone />,
        children: [
          {
            element: <RequirePasswordChange />,
            children: [
              {
                path: PATHS.pengelola,
                element: <PengelolaLayout />,
                children: [
                  { index: true, element: <OverviewPage /> },
                  { path: PATHS.pengelolaAlumni, element: <AlumniPage /> },
                  { path: PATHS.pengelolaAlumniDetail, element: <AlumniDetailPage /> },
                  { path: PATHS.pengelolaServices, element: <PengelolaServicesPage /> },
                  {
                    path: PATHS.pengelolaCategories,
                    element: (
                      <CategoriesPage
                        title="Data Layanan"
                        lead="Pantau layanan yang ditawarkan alumni dan kelola kategorinya."
                        tabs={<ServiceTabs />}
                      />
                    ),
                  },
                  { path: PATHS.pengelolaOrders, element: <PengelolaOrdersPage /> },
                  { path: PATHS.pengelolaRegions, element: <RegionsPage /> },
                  { path: PATHS.pengelolaVerification, element: <PengelolaVerificationPage /> },
                  { path: PATHS.pengelolaReports, element: <ReportsPage /> },
                  {
                    path: PATHS.pengelolaSettings,
                    element: <SettingsLayout />,
                    children: [
                      { index: true, element: <ProfileSettings /> },
                      { path: PATHS.pengelolaSettingsSecurity, element: <SecuritySettings /> },
                      {
                        path: PATHS.pengelolaSettingsNotifications,
                        element: <NotificationSettings />,
                      },
                      { path: PATHS.pengelolaSettingsPlatform, element: <PlatformInfoSettings /> },
                      { path: PATHS.pengelolaSettingsRules, element: <SystemRulesSettings /> },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: PATHS.home,
    element: <RootLayout />,
    errorElement: <RouteErrorPage standalone />,
    children: [
      {
        // Akun penyedia hanya memakai dasbor; halaman belanja jasa dialihkan ke sana.
        element: <BlockProviderRole />,
        children: [
          { index: true, element: <HomePage /> },
          { path: PATHS.services, element: <ServicesPage /> },
          { path: PATHS.map, element: <MapPage /> },
          // Tamu boleh memilih layanan & jadwal; masuk diminta sebelum Detail Pesanan.
          { path: PATHS.booking, element: <BookingPage /> },
        ],
      },
      { path: PATHS.about, element: <AboutPage /> },
      // Penyedia tetap bisa melihat pratinjau profil publik (tanpa tombol pesan).
      { path: PATHS.providerDetail, element: <ProviderDetailPage /> },
      {
        element: <RequireAuth allow="customer" />,
        children: [
          {
            element: <RequirePasswordChange />,
            children: [
              { path: PATHS.customerBookings, element: <CustomerBookingsPage /> },
              { path: PATHS.bookingDetail, element: <BookingDetailPage /> },
              { path: PATHS.bookingPayment, element: <PaymentStatusPage /> },
              {
                path: PATHS.bookingChat,
                element: <BookingChatPage />,
                errorElement: CUSTOMER_CHAT_ERROR,
              },
              { path: PATHS.profile, element: <ProfilePage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
