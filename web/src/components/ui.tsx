import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import log from '../assets/images/log.png';
import log2 from '../assets/images/log2.png';

export function Logo({ light = false }: { light?: boolean }) {
  // Logo « Tennis For All » du site d'origine : log2 (avec fond) sur fond foncé et sur mobile
  return (
    <Link to="/" className="flex items-center group" aria-label="Tennis For All — home">
      {light ? (
        <img src={log2} alt="Tennis For All" className="w-28 h-auto" />
      ) : (
        <>
          <img src={log} alt="Tennis For All" className="hidden sm:block w-24 md:w-28 h-auto transition-transform group-hover:scale-105" />
          <img src={log2} alt="Tennis For All" className="block sm:hidden w-24 h-auto" />
        </>
      )}
    </Link>
  );
}

export const Spinner = ({ className = '' }: { className?: string }) => <Loader2 className={`animate-spin ${className}`} size={20} />;

export function PageHeader({ eyebrow, title, accent, children }: { eyebrow: string; title: string; accent?: string; children?: ReactNode }) {
  return (
    <header className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-10">
      <p className="label text-orange mb-4">{eyebrow}</p>
      <h1 className="text-5xl sm:text-7xl font-black tracking-tighter leading-[0.9]">
        {title} {accent && <span className="text-orange">{accent}</span>}
      </h1>
      {children && <div className="mt-6 max-w-2xl text-lg text-navy/60 font-medium">{children}</div>}
    </header>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card p-10 text-center">
      <p className="text-xl font-black tracking-tight">{title}</p>
      {children && <div className="mt-2 text-navy/60 text-sm">{children}</div>}
    </div>
  );
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const c = { error: 'bg-red-50 text-red-700 border-red-100', success: 'bg-emerald-50 text-emerald-700 border-emerald-100', info: 'bg-orange/10 text-navy border-orange/20' }[kind];
  return <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${c}`}>{children}</div>;
}

const statusStyle: Record<string, string> = {
  CONFIRMED: 'bg-emerald-50 text-emerald-700', COMPLETED: 'bg-navy/10 text-navy', CANCELLED: 'bg-gray-100 text-gray-500',
  NO_SHOW: 'bg-red-50 text-red-600', PENDING: 'bg-orange/15 text-orange', PAID: 'bg-emerald-50 text-emerald-700', REFUNDED: 'bg-gray-100 text-gray-500',
};
export const Badge = ({ status }: { status: string }) => (
  <span className={`label !tracking-widest px-2.5 py-1 rounded-full ${statusStyle[status] ?? 'bg-gray-100'}`}>{status.replace('_', ' ')}</span>
);
