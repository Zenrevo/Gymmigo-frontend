import { Compass } from 'lucide-react';
import { EmptyState } from '../../components/kit';

/** Unknown page inside the signed-in app: say so instead of silently jumping to the dashboard. */
export default function AppNotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <EmptyState icon={Compass} title="Page not found" message="This link is old or mistyped." actionLabel="Go to home" actionTo="/app/dashboard" />
    </div>
  );
}
