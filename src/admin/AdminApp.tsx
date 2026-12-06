import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import {
  Activity, BadgeCheck, Bot, CreditCard, Database, Wallet, CalendarCheck, ClipboardList, Dumbbell, Flag, LogOut, Menu, MessageSquareWarning, Music2,
  Radio, ScrollText, Contact, ListTodo, Filter, Megaphone, Receipt, Waves, LineChart as LineChartIcon, Layers, ShieldCheck, Ticket, UserCog, Users, UsersRound, X, type LucideIcon,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import PageLoader from '../components/PageLoader';
import { cn, Text } from '../components/kit';
import { AdminAuthProvider } from './AdminAuth';
import { useAdmin } from './useAdmin';
import AdminLogin from './AdminLogin';
import { NoAccess } from './ui';
import { allowed } from './crm/logic';

const Live = lazy(() => import('./pages/Live'));
const OnlinePayments = lazy(() => import('./pages/OnlinePayments'));
const Money = lazy(() => import('./pages/Money'));
const UsersPage = lazy(() => import('./pages/UsersPage'));
const Verifications = lazy(() => import('./pages/Verifications'));
const Gyms = lazy(() => import('./pages/Gyms'));
const Trainers = lazy(() => import('./pages/Trainers'));
const Memberships = lazy(() => import('./pages/Memberships'));
const Bookings = lazy(() => import('./pages/Bookings'));
const Reviews = lazy(() => import('./pages/Reviews'));
const Community = lazy(() => import('./pages/Community'));
const Tracks = lazy(() => import('./pages/Tracks'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AuditLog = lazy(() => import('./pages/AuditLog'));
const AiAgents = lazy(() => import('./pages/AiAgents'));
const DataExplorer = lazy(() => import('./pages/DataExplorer'));
const User360 = lazy(() => import('./pages/User360'));
const Gym360 = lazy(() => import('./pages/Gym360'));
const Admins = lazy(() => import('./pages/Admins'));
const ApiActivity = lazy(() => import('./pages/ApiActivity'));
const Account = lazy(() => import('./pages/Account'));
const CrmCustomers = lazy(() => import('./pages/crm/Customers'));
const CrmCustomer360 = lazy(() => import('./pages/crm/Customer360'));
const CrmTasks = lazy(() => import('./pages/crm/Tasks'));
const CrmSegments = lazy(() => import('./pages/crm/Segments'));
const CrmCampaigns = lazy(() => import('./pages/crm/Campaigns'));
const CrmTransactions = lazy(() => import('./pages/crm/Transactions'));
const CrmEvents = lazy(() => import('./pages/crm/Events'));
const CrmAnalytics = lazy(() => import('./pages/crm/Analytics'));
const CrmLakehouse = lazy(() => import('./pages/crm/Lakehouse'));

type NavItem = { to: string; label: string; icon: LucideIcon; perm: string; element: ReactNode; group: string };

const NAV: NavItem[] = [
  { to: '', label: 'Live', icon: Activity, perm: 'dashboard.view', element: <Live />, group: 'Platform' },
  { to: 'crm', label: 'Customers', icon: Contact, perm: 'crm.view', element: <CrmCustomers />, group: 'CRM' },
  { to: 'crm/tasks', label: 'Tasks', icon: ListTodo, perm: 'crm.view', element: <CrmTasks />, group: 'CRM' },
  { to: 'crm/segments', label: 'Segments', icon: Filter, perm: 'crm.view', element: <CrmSegments />, group: 'CRM' },
  { to: 'crm/campaigns', label: 'Campaigns', icon: Megaphone, perm: 'crm.view', element: <CrmCampaigns />, group: 'CRM' },
  { to: 'crm/transactions', label: 'Transactions', icon: Receipt, perm: 'crm.view&payments.view', element: <CrmTransactions />, group: 'CRM' },
  { to: 'crm/events', label: 'Activity stream', icon: Waves, perm: 'crm.view', element: <CrmEvents />, group: 'CRM' },
  { to: 'crm/analytics', label: 'Analytics', icon: LineChartIcon, perm: 'analytics.view', element: <CrmAnalytics />, group: 'CRM' },
  { to: 'crm/lakehouse', label: 'Lakehouse', icon: Layers, perm: 'crm.view', element: <CrmLakehouse />, group: 'CRM' },
  { to: 'users', label: 'Users', icon: Users, perm: 'users.view', element: <UsersPage />, group: 'People' },
  { to: 'verifications', label: 'Verifications', icon: BadgeCheck, perm: 'verification.manage', element: <Verifications />, group: 'People' },
  { to: 'trainers', label: 'Trainers', icon: Dumbbell, perm: 'trainers.view', element: <Trainers />, group: 'People' },
  { to: 'gyms', label: 'Gyms', icon: ClipboardList, perm: 'gyms.view', element: <Gyms />, group: 'Business' },
  { to: 'memberships', label: 'Memberships', icon: Ticket, perm: 'memberships.view', element: <Memberships />, group: 'Business' },
  { to: 'bookings', label: 'Trainer bookings', icon: CalendarCheck, perm: 'bookings.view', element: <Bookings />, group: 'Business' },
  { to: 'money', label: 'Money', icon: Wallet, perm: 'payments.view', element: <Money />, group: 'Business' },
  { to: 'online-payments', label: 'Online payments', icon: CreditCard, perm: 'payments.view', element: <OnlinePayments />, group: 'Business' },
  { to: 'community', label: 'Community', icon: UsersRound, perm: 'community.moderate', element: <Community />, group: 'Trust & safety' },
  { to: 'community/music', label: 'Workout music', icon: Music2, perm: 'community.moderate', element: <Tracks />, group: 'Trust & safety' },
  { to: 'reviews', label: 'Reviews', icon: MessageSquareWarning, perm: 'reviews.moderate', element: <Reviews />, group: 'Trust & safety' },
  { to: 'data', label: 'Data explorer', icon: Database, perm: 'data.explore', element: <DataExplorer />, group: 'Control' },
  { to: 'ai', label: 'AI agents', icon: Bot, perm: 'ai.view', element: <AiAgents />, group: 'Control' },
  { to: 'settings', label: 'Features & settings', icon: Flag, perm: 'settings.view', element: <SettingsPage />, group: 'Control' },
  { to: 'activity', label: 'API activity', icon: Radio, perm: 'audit.view', element: <ApiActivity />, group: 'Control' },
  { to: 'audit', label: 'Audit log', icon: ScrollText, perm: 'audit.view', element: <AuditLog />, group: 'Control' },
  { to: 'admins', label: 'Admins & access', icon: ShieldCheck, perm: 'admins.manage|admins.team', element: <Admins />, group: 'Control' },
];

/** Everything under /admin: its own sign-in, session and layout (separate from the member app). */
export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLogin />} />
        <Route element={<Guard />}>
          <Route element={<Shell />}>
            {NAV.map(n => (
              <Route key={n.to} index={n.to === ''} path={n.to || undefined} element={<Gate perm={n.perm}>{n.element}</Gate>} />
            ))}
            <Route path="data/:table" element={<Gate perm="data.explore"><DataExplorer /></Gate>} />
            <Route path="data/:table/:id" element={<Gate perm="data.explore"><DataExplorer /></Gate>} />
            <Route path="crm/c/:id" element={<Gate perm="crm.view"><CrmCustomer360 /></Gate>} />
            <Route path="users/:id" element={<Gate perm="data.explore"><User360 /></Gate>} />
            <Route path="gyms/:id" element={<Gate perm="data.explore"><Gym360 /></Gate>} />
            <Route path="overview" element={<Navigate to="/admin" replace />} />
            <Route path="payments" element={<Navigate to="/admin/money" replace />} />
            <Route path="account" element={<Account />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Route>
      </Routes>
    </AdminAuthProvider>
  );
}

function Guard() {
  const { admin, loading } = useAdmin();
  if (loading) return <PageLoader fullScreen message="Opening admin…" />;
  if (!admin) return <Navigate to="/admin/login" replace />;
  return <Outlet />;
}

function Gate({ perm, children }: { perm: string; children: ReactNode }) {
  const { can } = useAdmin();
  return allowed(perm, can) ? <>{children}</> : <NoAccess />;
}

function Shell() {
  const { admin, can, logout } = useAdmin();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const items = NAV.filter(n => allowed(n.perm, can));
  const groups = [...new Set(items.map(n => n.group))];
  // Longest matching path wins (so /admin/crm/tasks is "Tasks", not "Customers").
  const current = pathname === '/admin' || pathname === '/admin/'
    ? NAV[0]
    : NAV.filter(n => n.to && (pathname === `/admin/${n.to}` || pathname.startsWith(`/admin/${n.to}/`))).sort((a, b) => b.to.length - a.to.length)[0];

  const nav = (
    <nav aria-label="Admin" className="flex flex-col gap-5">
      {groups.map(g => (
        <div key={g}>
          <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">{g}</p>
          {items.filter(n => n.group === g).map(n => (
            <NavLink
              key={n.to}
              to={n.to ? `/admin/${n.to}` : '/admin'}
              end={n.to === '' || n.to === 'community' || n.to === 'crm'}
              onClick={() => setOpen(false)}
              className={({ isActive }) => cn(
                'flex items-center gap-3 rounded-gm-md px-3 py-2 text-sm font-medium transition-colors',
                isActive ? 'bg-accent-soft text-accent-text' : 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
              )}
            >
              <n.icon size={18} aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="mt-auto border-t border-border pt-4">
      <NavLink to="/admin/account" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-gm-md px-3 py-2 hover:bg-surface-sunken">
        <UserCog size={18} className="text-ink-muted" aria-hidden />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink">{admin?.full_name || admin?.username}</span>
          <span className="block truncate text-xs text-ink-subtle">{admin?.role_label}</span>
        </span>
      </NavLink>
      <button onClick={() => void logout()} className="mt-1 flex w-full items-center gap-3 rounded-gm-md px-3 py-2 text-sm text-ink-muted hover:bg-surface-sunken hover:text-danger">
        <LogOut size={18} aria-hidden /> Sign out
      </button>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-background text-ink">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r border-border bg-surface p-4 lg:flex">
        <Brand />
        {nav}
        {footer}
      </aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-overlay" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-6 overflow-y-auto bg-surface p-4 shadow-float">
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-gm-md p-2 hover:bg-surface-sunken"><X size={20} /></button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-gm-md p-2 hover:bg-surface-sunken"><Menu size={20} /></button>
          <Text variant="subtitle" truncate>{current?.label ?? 'Account'}</Text>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          <Suspense fallback={<PageLoader message="" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2 px-1">
      <BrandLogo size={36} />
      <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Admin</span>
    </div>
  );
}
