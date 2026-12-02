import { lazy, Suspense, useEffect, useState } from 'react';
import { Dumbbell, Trophy } from 'lucide-react';
import { SegmentedControl, Text } from '../../components/kit';
import { useAuth } from '../../context/AuthContext';
import { Navigate, useSearchParams } from 'react-router-dom';
import PageLoader from '../../components/PageLoader';
import GymHome from './GymHome';
import SportsHome from './SportsHome';
import { StartChecklist } from './StartChecklist';
import { TodayRail } from './TodayRail';
import { ModeSwitch } from '../../components/community/ModeSwitch';
import { HOME_MODE_KEY, readHomeMode, type HomeMode } from './homeMode';

const OwnerHome = lazy(() => import('../Owner/OwnerHome'));
const TrainerHome = lazy(() => import('../Trainer/TrainerHome'));

/** Old `/app/dashboard?tab=…` trainer links → the trainer pages. */
const TRAINER_TAB: Record<string, string> = {
  clients: 'clients', bookings: 'clients', schedule: 'schedule', sessions: 'schedule', packages: 'packages',
  certifications: 'profile', gallery: 'profile', settings: 'profile', reviews: 'profile',
};

const greeting = (h: number) => (h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');

function MemberHome() {
  const { user } = useAuth();
  const [mode, setMode] = useState<HomeMode>(readHomeMode);
  useEffect(() => {
    try {
      localStorage.setItem(HOME_MODE_KEY, mode);
    } catch {
      // private mode: the choice just isn't remembered
    }
  }, [mode]);
  const first = user?.full_name?.split(' ')[0];
  const now = new Date();
  return (
    <div className="flex flex-col gap-6">
      {/* Phones: the Fitness | Community switch lives here (the top bar has it from tablet width up). */}
      <ModeSwitch mode="fitness" className="md:hidden" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Text variant="label" tone="subtle">
            {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
          <Text variant="h1" as="h1" className="mt-1">
            {greeting(now.getHours())}
            {first ? `, ${first}` : ''}
          </Text>
        </div>
        <SegmentedControl
          aria-label="Home mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'gym', label: 'Gym', icon: Dumbbell },
            { value: 'sports', label: 'Sports', icon: Trophy },
          ]}
          className="w-full sm:w-[260px]"
        />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <StartChecklist />
          {mode === 'gym' ? <GymHome /> : <SportsHome />}
        </div>
        <div className="lg:sticky lg:top-[96px]">
          <TodayRail />
        </div>
      </div>
    </div>
  );
}

/** Home for the active role. Owner and trainer homes load only for those roles. */
export default function HomePage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const role = user?.active_role;
  const legacyTab = role === 'trainer' ? TRAINER_TAB[params.get('tab') ?? ''] : undefined;
  if (legacyTab) return <Navigate to={`/app/trainer/${legacyTab}`} replace />;
  if (role === 'user') return <MemberHome />;
  if (role === 'gym_owner' || role === 'gym_manager' || role === 'trainer') {
    return (
      <Suspense fallback={<PageLoader />}>
        {role === 'trainer' ? (
          <div className="flex flex-col gap-4">
            <ModeSwitch mode="fitness" className="md:hidden" />
            <TrainerHome />
          </div>
        ) : (
          <OwnerHome />
        )}
      </Suspense>
    );
  }
  return <Navigate to="/onboarding/role" replace />;
}
