import { Check } from 'lucide-react';
import { Container, Eyebrow, Faq } from '../../components/marketing/Site';
import { AboveFold, Reveal } from '../../components/marketing/Motion';
import { MoneyFlow } from '../../components/marketing/Diagrams';
import { usePageMeta } from '../../components/marketing/usePageMeta';
import { PublicSiteFrame } from './PublicSiteFrame';
import { pricingFaqs, pricingRows } from './publicSiteContent';
import { OWNER_FEATURES, PRICING, inrWhole, onlineExample } from './productFacts';

const EXAMPLE = 1500;

export default function PricingPage() {
  usePageMeta({
    title: 'Pricing: Gymmigo is free for gyms',
    description: `Free gym management for every gym. A refundable ${PRICING.setupDeposit} setup deposit and ${PRICING.onlineFee} only on online payments. Free for members and trainers.`,
  });
  const ex = onlineExample(EXAMPLE);
  return (
    <PublicSiteFrame active="pricing">
      {actions => (
        <>
          <AboveFold>
            <section className="pb-14 pt-14 sm:pt-20">
              <Container>
                <Reveal className="max-w-2xl">
                  <Eyebrow>Pricing</Eyebrow>
                  <h1 className="mt-4 font-display text-[40px] font-extrabold leading-[1.04] tracking-[-0.04em] sm:text-[56px]">Free for every gym.</h1>
                  <p className="mt-5 text-[18px] leading-8 text-ink-muted">
                    No monthly fee, no per-member fee. A one-time setup deposit you get back, and a small fee only when members pay you online.
                  </p>
                </Reveal>
              </Container>
            </section>
          </AboveFold>

          <section className="pb-20">
            <Container className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
              <Reveal className="flex flex-col rounded-3xl border border-ink bg-ink p-8 text-background sm:p-10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-[26px] font-bold tracking-[-0.02em]">Gymmigo for gyms</h2>
                  <span className="rounded-full bg-cta px-3 py-1 text-[12px] font-semibold text-white">Everything included</span>
                </div>
                <p className="mt-6 font-display text-[56px] font-extrabold leading-none tracking-[-0.04em]">₹0<span className="ml-2 text-[18px] font-semibold opacity-70">/ month</span></p>
                <dl className="mt-8 grid gap-4 sm:grid-cols-3">
                  <Stat label="Setup deposit" value={PRICING.setupDeposit} note="refunded when your contract ends" />
                  <Stat label="Online payments" value={PRICING.onlineFee} note="per payment, gateway included" />
                  <Stat label="Desk payments" value={PRICING.deskFee} note="cash, UPI or card at your desk" />
                </dl>
                <ul className="mt-9 grid flex-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                  {OWNER_FEATURES.flatMap(g => g.items).slice(0, 12).map(f => (
                    <li key={f} className="flex gap-3 text-[15px] leading-6">
                      <Check size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                      <span className="opacity-85">{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => actions.openLead('pricing', 'pricing free plan')}
                  className="mt-10 inline-flex h-12 items-center justify-center rounded-full bg-cta text-[15px] font-semibold text-white transition-colors hover:bg-cta-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  List your gym free
                </button>
              </Reveal>

              <Reveal delay={0.08} className="flex flex-col rounded-3xl border border-border bg-surface p-8 sm:p-10">
                <Eyebrow>Example</Eyebrow>
                <h2 className="mt-3 font-display text-[24px] font-bold tracking-[-0.02em]">A {inrWhole(EXAMPLE)} membership</h2>
                <MoneyFlow amount={EXAMPLE} fee={ex.fee} net={ex.net} className="mt-6" />
                <div className="mt-6 space-y-3 text-[15px] leading-6 text-ink-muted">
                  <p><strong className="text-ink">Paid online:</strong> you receive {inrWhole(ex.net[0])}–{inrWhole(ex.net[1])} in your bank. The member pays {inrWhole(EXAMPLE)}, nothing extra.</p>
                  <p><strong className="text-ink">Paid at your desk:</strong> you keep the full {inrWhole(EXAMPLE)}. Record it in Gymmigo and the membership is active.</p>
                </div>
              </Reveal>
            </Container>
          </section>

          <section className="border-t border-border py-20 sm:py-24" aria-labelledby="pricing-table">
            <Container>
              <h2 id="pricing-table" className="font-display text-[30px] font-extrabold tracking-[-0.03em] sm:text-[38px]">Every charge, in one table.</h2>
              <div className="mt-10 overflow-hidden rounded-2xl border border-border">
                <table className="w-full text-left">
                  <tbody>
                    {pricingRows.map(r => (
                      <tr key={r.item} className="border-b border-border last:border-0 max-sm:flex max-sm:flex-col max-sm:gap-1 max-sm:px-5 max-sm:py-4">
                        <th scope="row" className="w-[28%] px-6 py-5 align-top text-[15px] font-semibold max-sm:w-auto max-sm:p-0">{r.item}</th>
                        <td className="w-[22%] px-6 py-5 align-top font-display text-[17px] font-bold text-accent max-sm:w-auto max-sm:p-0">{r.value}</td>
                        <td className="px-6 py-5 align-top text-[15px] leading-6 text-ink-muted max-sm:p-0">{r.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Container>
          </section>

          <section className="border-t border-border bg-surface py-20 sm:py-28" aria-labelledby="pricing-faq">
            <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <Eyebrow>Questions</Eyebrow>
                <h2 id="pricing-faq" className="mt-3 font-display text-[34px] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">About pricing.</h2>
              </div>
              <Faq items={pricingFaqs} />
            </Container>
          </section>
        </>
      )}
    </PublicSiteFrame>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl bg-white/5 p-4">
      <dt className="text-[12px] font-semibold uppercase tracking-wider opacity-60">{label}</dt>
      <dd className="mt-1 font-display text-[22px] font-extrabold tracking-[-0.02em]">{value}</dd>
      <dd className="mt-1 text-[13px] leading-5 opacity-70">{note}</dd>
    </div>
  );
}
