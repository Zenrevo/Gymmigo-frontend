import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import { Text } from '../../components/kit';

/** Simple centred frame for the public payment pages (works signed in or not). */
export function PaymentFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center bg-background px-4 py-8">
      <Link to="/" aria-label="Gymmigo home" className="mb-6">
        <BrandLogo size={40} />
      </Link>
      <main className="w-full max-w-[440px]">{children}</main>
      <p className="mt-6 flex items-center gap-1.5 text-ink-subtle">
        <ShieldCheck size={14} aria-hidden />
        <Text as="span" variant="caption" tone="subtle">Payments are processed securely by Cashfree.</Text>
      </p>
    </div>
  );
}

