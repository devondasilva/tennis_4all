import type { ReactNode } from 'react';
import { CreditCard, FlaskConical, Ticket, Wallet } from 'lucide-react';
import type { SiteConfig } from '../lib/api';

export type PayChoice = 'card' | 'cashapp' | 'paypal' | 'credit' | 'demo';
export const providerFor = (c: PayChoice) => (c === 'card' || c === 'cashapp' ? 'stripe' : c);

const CashAppIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden><rect width="24" height="24" rx="6" fill="#00D632" /><path d="M13.6 7.9c.9.2 1.7.6 2.2 1.1l.9-1.1-1.4-1.1.5-1.6-1.6-.4-.4 1.5c-.6-.1-1.2-.1-1.7 0l-.4-1.6-1.6.4.5 1.7c-1.5.6-2.4 1.8-2.4 3.2 0 2.2 2 2.9 3.6 3.4 1.3.4 2 .7 2 1.4 0 .7-.8 1.1-1.8 1.1-1.1 0-2.2-.5-2.9-1.2L8 16.1l1.4 1.1-.5 1.7 1.6.4.4-1.6c.7.1 1.4.1 2 0l.4 1.6 1.6-.4-.5-1.8c1.4-.6 2.2-1.7 2.2-3.1 0-2.1-1.8-2.8-3.5-3.3-1.3-.4-2.1-.7-2.1-1.4 0-.6.6-1 1.5-1 .5 0 .9.1 1.1.2z" fill="#fff" /></svg>
);
const PayPalIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden><path fill="#003087" d="M8.3 21H4.6a.5.5 0 0 1-.5-.6L6.9 3.4c.1-.4.4-.6.8-.6h6c3 0 5 1.6 4.4 4.7-.7 3.7-3.3 5-6.4 5H9.8l-1 6.5-.5 2z" /><path fill="#009cde" d="M18.9 7.8c-.7 3.9-3.2 5.3-6.5 5.3h-1.2c-.4 0-.7.3-.8.7l-.9 5.6-.3 1.6h3.1c.4 0 .7-.3.7-.6l.6-3.7c.1-.4.4-.6.8-.6h.5c2.9 0 5-1.2 5.6-4.6.3-1.6 0-2.9-1-3.7z" /></svg>
);

export default function PaymentPicker({ config, value, onChange, creditsLeft = 0, allowCredit = false }: {
  config: SiteConfig | null; value: PayChoice | null; onChange: (c: PayChoice) => void; creditsLeft?: number; allowCredit?: boolean;
}) {
  const p = config?.payments;
  const opts: { id: PayChoice; label: string; sub: string; icon: ReactNode; show: boolean }[] = [
    { id: 'credit', label: 'Use my package', sub: `${creditsLeft} session${creditsLeft > 1 ? 's' : ''} left`, icon: <Ticket size={20} className="text-orange" />, show: allowCredit && creditsLeft > 0 },
    { id: 'card', label: 'Debit / Credit card', sub: 'Visa, Mastercard, Amex · Apple & Google Pay', icon: <CreditCard size={20} />, show: !!p?.stripe },
    { id: 'cashapp', label: 'Cash App Pay', sub: 'Approve in your Cash App', icon: <CashAppIcon />, show: !!p?.stripe && p.stripeMethods.includes('cashapp') },
    { id: 'paypal', label: 'PayPal', sub: 'PayPal balance or card as guest', icon: <PayPalIcon />, show: !!p?.paypal },
    { id: 'demo', label: 'Demo payment', sub: 'Test mode — no real charge', icon: <FlaskConical size={20} />, show: !!p?.demo },
  ];
  const visible = opts.filter((o) => o.show);
  if (!visible.length) {
    return <p className="text-sm text-navy/60 flex gap-2 items-center"><Wallet size={16} /> Online payment is being set up — please contact us to book.</p>;
  }
  return (
    <div className="grid gap-2.5" role="radiogroup" aria-label="Payment method">
      {visible.map((o) => (
        <button
          type="button"
          role="radio"
          aria-checked={value === o.id}
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`flex items-center gap-4 text-left rounded-2xl border-2 px-4 py-3.5 transition-all ${value === o.id ? 'border-orange bg-orange/5' : 'border-gray-100 bg-white hover:border-navy/20'}`}
        >
          <span className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center shrink-0">{o.icon}</span>
          <span className="flex-1">
            <span className="block font-black tracking-tight">{o.label}</span>
            <span className="block text-xs text-navy/50 font-semibold">{o.sub}</span>
          </span>
          <span className={`w-5 h-5 rounded-full border-2 ${value === o.id ? 'border-orange bg-orange shadow-[inset_0_0_0_3px_white]' : 'border-gray-300'}`} />
        </button>
      ))}
    </div>
  );
}
