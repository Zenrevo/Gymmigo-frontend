import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { GymProvider } from './context/GymContext';
import { ThemeProvider } from './theme/ThemeProvider';
import { NotificationContainer } from './components/Toast';
import PageLoader from './components/PageLoader';
import { DialogHost } from './components/kit';
import { resolveGuardRedirect } from './auth/onboarding';
import NotFoundPage from './pages/Public/NotFoundPage';
import AppErrorBoundary from './components/AppErrorBoundary';
import AppNotFound from './pages/NotFound/AppNotFound';
import { RobotsGuard } from './seo/RobotsGuard';
import PrivacyPolicy from './pages/Public/PrivacyPolicy';
import TermsConditions from './pages/Public/TermsConditions';
import ContactUs from './pages/Public/ContactUs';
import LandingPage from './pages/Public/LandingPage';
import MembersPage from './pages/Public/MembersPage';
import GymOwnersPage from './pages/Public/GymOwnersPage';
import TrainersPage from './pages/Public/TrainersPage';
import PricingPage from './pages/Public/PricingPage';
import { activityRoutes } from './routes/activityRoutes';
import { migoRoutes } from './routes/migoRoutes';
import { runTogetherRoutes } from './routes/runTogetherRoutes';
import { communityRoutes } from './routes/communityRoutes';
import { CommunitySheets } from './routes/communityPages';
import './index.css';

const AdminApp = lazy(() => import('./admin/AdminApp'));
const MainLayout = lazy(() => import('./layouts/MainLayout'));
const WithLocation = lazy(() => import('./layouts/WithLocation'));
const WelcomePage = lazy(() => import('./pages/Auth/WelcomePage'));
const LoginPage = lazy(() => import('./pages/Auth/LoginPage'));
const RoleSelectPage = lazy(() => import('./pages/Onboarding/RoleSelectPage'));
const ProfileDetailsPage = lazy(() => import('./pages/Onboarding/ProfileDetailsPage'));
const LocationPage = lazy(() => import('./pages/Onboarding/LocationPage'));
const PublicFitCard = lazy(() => import('./pages/Public/PublicFitCard'));
const HomePage = lazy(() => import('./pages/Home/HomePage'));
const CoinsPage = lazy(() => import('./pages/Member/CoinsPage'));
const DayPage = lazy(() => import('./pages/Member/DayPage'));
const MyAnalyticsPage = lazy(() => import('./pages/Member/MyAnalyticsPage'));
const MigoTodayPage = lazy(() => import('./pages/Member/MigoTodayPage'));
const Discovery = lazy(() => import('./pages/Discovery/Discovery'));
const GymProfile = lazy(() => import('./pages/Discovery/GymProfile'));
const TrainerProfile = lazy(() => import('./pages/Discovery/TrainerProfile'));
const SessionDetail = lazy(() => import('./pages/Dashboard/SessionDetail'));
const Profile = lazy(() => import('./pages/Profile/Profile'));
const MyFitnessCardPage = lazy(() => import('./pages/Profile/MyFitnessCardPage'));
const WatchGuidePage = lazy(() => import('./pages/Devices/WatchGuidePage'));
const MyMembershipsPage = lazy(() => import('./pages/Memberships/MyMembershipsPage'));
const AddGymPage = lazy(() => import('./pages/Dashboard/AddGymPage'));
const GymManageDashboard = lazy(() => import('./pages/Dashboard/GymManageDashboard'));
const OverviewTab = lazy(() => import('./pages/Dashboard/gym-tabs/OverviewTab'));
const MembersTab = lazy(() => import('./pages/Dashboard/gym-tabs/MembersTab'));
const PlansTab = lazy(() => import('./pages/Dashboard/gym-tabs/PlansTab'));
const EquipmentTab = lazy(() => import('./pages/Dashboard/gym-tabs/EquipmentTab'));
const ScheduleTab = lazy(() => import('./pages/Dashboard/gym-tabs/ScheduleTab'));
const AmenitiesTab = lazy(() => import('./pages/Dashboard/gym-tabs/AmenitiesTab'));
const GalleryTab = lazy(() => import('./pages/Dashboard/gym-tabs/GalleryTab'));
const ReviewsTab = lazy(() => import('./pages/Dashboard/gym-tabs/ReviewsTab'));
const SettingsTab = lazy(() => import('./pages/Dashboard/gym-tabs/SettingsTab'));
const NotificationsPage = lazy(() => import('./pages/Notifications/NotificationsPage'));
const PaymentStatusPage = lazy(() => import('./pages/Payments/PaymentStatusPage'));
const PayInvoicePage = lazy(() => import('./pages/Payments/PayInvoicePage'));
const TrainerBookings = lazy(() => import('./pages/Trainer/TrainerBookings'));
const TrainerSchedule = lazy(() => import('./pages/Trainer/TrainerSchedule'));
const TrainerPackages = lazy(() => import('./pages/Trainer/TrainerPackages'));
const TrainerWorkspaceProfile = lazy(() => import('./pages/Trainer/TrainerProfile'));
const BillingTab = lazy(() => import('./pages/Dashboard/gym-tabs/suite/BillingTab'));
const RemindersTab = lazy(() => import('./pages/Dashboard/gym-tabs/suite/RemindersTab'));
const PosTab = lazy(() => import('./pages/Dashboard/gym-tabs/suite/PosTab'));
const TrainersTab = lazy(() => import('./pages/Dashboard/gym-tabs/suite/TrainersTab'));
const AnalyticsTab = lazy(() => import('./pages/Dashboard/gym-tabs/suite/AnalyticsTab'));
const MemberAnalyticsPage = lazy(() => import('./pages/Dashboard/gym-tabs/suite/MemberAnalyticsPage'));
const TeamTab = lazy(() => import('./pages/Dashboard/gym-tabs/TeamTab'));
const ReferralLeadsTab = lazy(() => import('./pages/Dashboard/gym-tabs/ReferralLeadsTab'));

const KitGallery = import.meta.env.DEV ? lazy(() => import('./pages/Dev/KitGallery')) : null;

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

/**
 * Guards /app and onboarding routes. App routes need a finished onboarding for the active role;
 * onboarding routes (requireOnboarding=false) only need a session.
 */
const ProtectedRoute = ({ children, requireOnboarding = true }: { children: ReactNode; requireOnboarding?: boolean }) => {
  const { user, token, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading || (token && !user)) return <PageLoader fullScreen message="Signing you in…" />;
  const redirect = resolveGuardRedirect({ hasToken: !!token, user, requireOnboarding });
  if (redirect) return <Navigate to={redirect} replace state={redirect === '/login' ? { from: location.pathname + location.search } : undefined} />;
  return <>{children}</>;
};

const NotFoundRedirect = () => {
  const { isLoading } = useAuth();
  if (isLoading) return null;
  return <NotFoundPage />;
};

/** Old /register-role links (marketing pages, emails) → the new role step, keeping ?role=. */
const RegisterRoleRedirect = () => {
  const { search } = useLocation();
  return <Navigate to={`/onboarding/role${search}`} replace />;
};


const AppRoutes = () => (
  <Suspense fallback={<PageLoader fullScreen message="" />}>
  <RobotsGuard />
  <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/admin/*" element={<AdminApp />} />
    <Route path="/welcome" element={<WelcomePage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/privacy" element={<PrivacyPolicy />} />
    <Route path="/terms" element={<TermsConditions />} />
    <Route path="/contact" element={<ContactUs />} />
    <Route path="/members" element={<MembersPage />} />
    <Route path="/gym-owners" element={<GymOwnersPage />} />
    <Route path="/trainers" element={<TrainersPage />} />
    <Route path="/pricing" element={<PricingPage />} />
    <Route path="/clubs/*" element={<Navigate to="/" replace />} />
    <Route path="/fitcard/:inviteCode" element={<PublicFitCard />} />
    <Route path="/fitness-card/:cardCode" element={<PublicFitCard />} />
    <Route path="/payments/:orderId" element={<PaymentStatusPage />} />
    <Route path="/pay/:token" element={<PayInvoicePage />} />

    <Route path="/register-role" element={<RegisterRoleRedirect />} />
    <Route path="/onboarding" element={<Navigate to="/onboarding/role" replace />} />
    <Route element={<WithLocation />}>
    <Route path="/onboarding/role" element={<ProtectedRoute requireOnboarding={false}><RoleSelectPage /></ProtectedRoute>} />
    <Route path="/onboarding/profile" element={<ProtectedRoute requireOnboarding={false}><ProfileDetailsPage /></ProtectedRoute>} />
    <Route path="/onboarding/location" element={<ProtectedRoute requireOnboarding={false}><LocationPage /></ProtectedRoute>} />

    <Route path="/app" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
      <Route index element={<Navigate to="/app/dashboard" replace />} />
      <Route path="dashboard" element={<HomePage />} />
      <Route path="coins" element={<CoinsPage />} />
      <Route path="day/:date" element={<DayPage />} />
      <Route path="my-analytics" element={<MyAnalyticsPage />} />
      <Route path="migo-today" element={<MigoTodayPage />} />
      <Route path="discovery" element={<Discovery />} />
      <Route path="gyms/:gymId" element={<GymProfile />} />
      <Route path="trainers/:trainerId" element={<TrainerProfile />} />
      <Route path="trainer" element={<Navigate to="/app/dashboard" replace />} />
      <Route path="trainer/clients" element={<TrainerBookings />} />
      <Route path="trainer/schedule" element={<TrainerSchedule />} />
      <Route path="trainer/packages" element={<TrainerPackages />} />
      <Route path="trainer/profile" element={<TrainerWorkspaceProfile />} />
      <Route path="sessions/:sessionId" element={<SessionDetail />} />
      <Route path="profile" element={<Profile />} />
      <Route path="profile/card" element={<MyFitnessCardPage />} />
      <Route path="devices" element={<WatchGuidePage />} />
      <Route path="memberships" element={<MyMembershipsPage />} />
      <Route path="wallet-transactions" element={<Navigate to="/app/profile" replace />} />
      <Route path="clubs/*" element={<Navigate to="/app" replace />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="rank-run" element={<Navigate to="/app/run-together" replace />} />
      {migoRoutes}
      {activityRoutes}
      {runTogetherRoutes}
      {communityRoutes}
      <Route path="*" element={<AppNotFound />} />
      <Route path="gym-owner/add-gym" element={<AddGymPage />} />
      <Route path="gym-owner/gyms/:gymId" element={<GymProvider><GymManageDashboard /></GymProvider>}>
        <Route index element={<OverviewTab />} />
        <Route path="members" element={<MembersTab />} />
        <Route path="clubs" element={<Navigate to=".." relative="path" replace />} />
        <Route path="plans" element={<PlansTab />} />
        <Route path="equipment" element={<EquipmentTab />} />
        <Route path="schedule" element={<ScheduleTab />} />
        <Route path="amenities" element={<AmenitiesTab />} />
        <Route path="gallery" element={<GalleryTab />} />
        <Route path="reviews" element={<ReviewsTab />} />
        <Route path="settings" element={<SettingsTab />} />
        <Route path="finance" element={<Navigate to="../billing?view=ledger" replace />} />
        <Route path="stats" element={<Navigate to="../analytics" replace />} />
        <Route path="analytics" element={<AnalyticsTab />} />
        <Route path="billing" element={<BillingTab />} />
        <Route path="reminders" element={<RemindersTab />} />
        <Route path="pos" element={<PosTab />} />
        <Route path="trainers" element={<TrainersTab />} />
        <Route path="members/:userId" element={<MemberAnalyticsPage />} />
        <Route path="team" element={<TeamTab />} />
        <Route path="leads" element={<ReferralLeadsTab />} />
      </Route>
      {KitGallery ? (
        <Route
          path="dev/kit"
          element={
            <Suspense fallback={<PageLoader />}>
              <KitGallery />
            </Suspense>
          }
        />
      ) : null}
    </Route>
    </Route>
    <Route path="*" element={<NotFoundRedirect />} />
  </Routes>
  </Suspense>
);

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppErrorBoundary fullScreen>
          <AuthProvider>
              <NotificationProvider>
                <NotificationContainer />
                <DialogHost />
                <Suspense fallback={null}>
                  <CommunitySheets />
                </Suspense>
                <AppRoutes />
              </NotificationProvider>
          </AuthProvider>
          </AppErrorBoundary>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
