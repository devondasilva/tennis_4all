import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import { api, STATUS_FR } from '../api';

export function useData<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try { setData(await api<T>(path)); setError(null); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload };
}

export const Spinner = ({ className = '' }: { className?: string }) => <Loader2 size={18} className={`animate-spin ${className}`} />;

export function PageTitle({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div>
        <h1 className="text-4xl font-black tracking-tighter">{title}</h1>
        {sub && <p className="text-navy/50 font-semibold mt-1">{sub}</p>}
      </div>
      <div className="flex gap-2 flex-wrap">{children}</div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto" role="dialog" aria-modal>
      <div className="fixed inset-0 bg-navy/70 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-white rounded-3xl shadow-2xl w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} my-auto`}>
        <div className="flex justify-between items-center px-6 pt-6">
          <h2 className="text-2xl font-black tracking-tighter">{title}</h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100" aria-label="Fermer"><X size={18} /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="label !tracking-widest text-navy/40">{label}</span>
      {children}
    </label>
  );
}

const tone: Record<string, string> = {
  CONFIRMED: 'bg-emerald-50 text-emerald-700', PAID: 'bg-emerald-50 text-emerald-700', COMPLETED: 'bg-navy/10 text-navy',
  PENDING: 'bg-orange/15 text-orange', CANCELLED: 'bg-gray-100 text-gray-500', REFUNDED: 'bg-gray-100 text-gray-500',
  NO_SHOW: 'bg-red-50 text-red-600', FAILED: 'bg-red-50 text-red-600',
};
export const Status = ({ s }: { s: string }) => (
  <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full whitespace-nowrap ${tone[s] ?? 'bg-gray-100'}`}>{STATUS_FR[s] ?? s}</span>
);

export function ErrorBox({ children }: { children: ReactNode }) {
  return children ? <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">{children}</div> : null;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-2 text-sm font-bold">
      <span className={`w-10 h-6 rounded-full p-0.5 transition-colors ${checked ? 'bg-emerald-500' : 'bg-gray-300'}`}>
        <span className={`block w-5 h-5 bg-white rounded-full shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
      </span>
      {label}
    </button>
  );
}

/** Exécute une action API avec gestion d'erreur simple. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    try { return await fn(); } catch (e) { setError((e as Error).message); return undefined; } finally { setBusy(false); }
  };
  return { busy, error, setError, run };
}

export const Empty = ({ children }: { children: ReactNode }) => <div className="text-center py-14 text-navy/40 font-bold">{children}</div>;
