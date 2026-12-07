import type { InputHTMLAttributes } from 'react';
import { useState, type FormEvent } from 'react';
import { Lock, Mail, Phone, User, X } from 'lucide-react';
import { useApp } from '../lib/store';
import { Alert, Spinner } from './ui';

function Field({ icon: Icon, label, ...p }: { icon: typeof Mail; label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1">
      <span className="label !tracking-widest text-gray-400">{label}</span>
      <span className="relative block">
        <Icon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
        <input {...p} className="input !pl-11 !bg-gray-50 !border-gray-100" />
      </span>
    </label>
  );
}

export default function AuthModal() {
  const { authOpen, closeAuth, login, register } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!authOpen) return null;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setErr(null);
    try {
      if (mode === 'login') await login(f.email, f.password);
      else await register(f);
      closeAuth(true);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-navy/90 backdrop-blur-sm" onClick={() => closeAuth()} />
      <div className="relative bg-white w-full max-w-md rounded-[2rem] shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="p-6 sm:p-10">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-black tracking-tighter">
              {mode === 'login' ? 'Client' : 'Create'} <span className="text-orange">{mode === 'login' ? 'Portal' : 'Account'}</span>
            </h2>
            <button onClick={() => closeAuth()} className="p-2 hover:bg-gray-100 rounded-full" aria-label="Close"><X size={20} /></button>
          </div>

          <div className="grid grid-cols-2 bg-gray-100 rounded-xl p-1 mb-6">
            {(['login', 'register'] as const).map((m) => (
              <button key={m} onClick={() => { setMode(m); setErr(null); }} className={`label !tracking-widest py-2.5 rounded-lg transition-all ${mode === m ? 'bg-white shadow text-navy' : 'text-gray-400'}`}>
                {m === 'login' ? 'Sign In' : 'New Player'}
              </button>
            ))}
          </div>

          <form className="space-y-4" onSubmit={submit}>
            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-3">
                <Field icon={User} label="First name" name="firstName" required autoComplete="given-name" />
                <Field icon={User} label="Last name" name="lastName" required autoComplete="family-name" />
              </div>
            )}
            <Field icon={Mail} label="Email Address" name="email" type="email" required autoComplete="email" placeholder="player@tennis.com" />
            {mode === 'register' && <Field icon={Phone} label="Phone (optional)" name="phone" type="tel" autoComplete="tel" />}
            <Field icon={Lock} label="Password" name="password" type="password" required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="••••••••" />
            {mode === 'register' && (
              <label className="block space-y-1">
                <span className="label !tracking-widest text-gray-400">Current level</span>
                <select name="level" className="input !bg-gray-50 !border-gray-100" defaultValue="BEGINNER">
                  <option value="BEGINNER">Beginner / Recreational</option>
                  <option value="INTERMEDIATE">Intermediate / Club Player</option>
                  <option value="ADVANCED">Advanced / Tournament Competitor</option>
                </select>
              </label>
            )}
            {err && <Alert>{err}</Alert>}
            <button disabled={busy} className="btn-navy w-full !py-4 mt-2">
              {busy ? <Spinner /> : mode === 'login' ? 'Sign In' : 'Create my account'}
            </button>
          </form>
          <p className="text-center label !text-[9px] !tracking-widest text-gray-400 mt-6">Player & Schedule Management System</p>
        </div>
      </div>
    </div>
  );
}
