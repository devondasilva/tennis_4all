import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { api, type Program } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { Alert, PageHeader, Spinner } from '../components/ui';

export function About() {
  const { settings } = useApp();
  return (
    <>
      <PageHeader eyebrow="The Academy Story" title="Tennis is for" accent="everyone.">
        {settings.siteName ?? 'Tennis 4 All'} was built on one idea: great coaching shouldn't be reserved for a few. Whether you're picking up a racquet for the first time or chasing a ranking, we build a plan around you.
      </PageHeader>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-3 gap-5">
        {[
          { n: settings.yearsCoaching ?? '12+', l: 'Years Pro Coaching' },
          { n: settings.playersCoached ?? '850+', l: 'Players Accelerated' },
          { n: '4', l: 'Programs, all levels' },
        ].map((s) => (
          <div key={s.l} className="card p-8"><p className="text-6xl font-black tracking-tighter text-orange">{s.n}</p><p className="label text-navy/40 mt-2">{s.l}</p></div>
        ))}
        <div className="lg:col-span-2 card p-8 sm:p-12 space-y-5 text-lg text-navy/70 leading-relaxed">
          <p className="text-3xl font-black tracking-tighter text-navy">Results-Driven Court Strategy.</p>
          <p>Every player starts with an assessment of technique, movement and match habits. From there we design a progression: clear goals, the right drills, and honest video feedback.</p>
          <p>Kids learn through play, adults through structure, competitors through pressure. The constant? Energy, patience and a lot of tennis balls.</p>
        </div>
        <div className="rounded-[1.75rem] bg-navy text-white p-8 sm:p-10 flex flex-col justify-between">
          <p className="text-3xl font-black tracking-tighter">Ready for your first session?</p>
          <Link to="/book" className="btn-orange mt-8">Book now</Link>
        </div>
      </div>
    </>
  );
}

export function Contact() {
  const { settings } = useApp();
  const { data: programs } = useFetch<Program[]>('/programs');
  const { data: locations } = useFetch<{ id: string; name: string; city: string | null }[]>('/locations');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setState('busy');
    setErr(null);
    try {
      await api('/contact', { body: { ...f, phone: f.phone || undefined } });
      setState('sent');
    } catch (x) { setErr((x as Error).message); setState('idle'); }
  };

  return (
    <>
      <PageHeader eyebrow="Get in Touch_" title="Let's talk" accent="tennis." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 card p-6 sm:p-10">
          <p className="label text-orange mb-6">Consultation Request</p>
          {state === 'sent' ? (
            <Alert kind="success">Thanks! We'll get back to you within 24 hours.</Alert>
          ) : (
            <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
              <input name="name" required minLength={2} placeholder="Full name" className="input" autoComplete="name" />
              <input name="email" type="email" required placeholder="Email Address" className="input" autoComplete="email" />
              <input name="phone" placeholder="Phone (optional)" className="input" autoComplete="tel" />
              <select name="level" className="input" defaultValue="Beginner / Recreational">
                <option>Beginner / Recreational</option><option>Intermediate / Club Player</option><option>Advanced / Tournament Competitor</option>
              </select>
              <select name="program" className="input sm:col-span-2" defaultValue="">
                <option value="" disabled>Preferred Program</option>
                {programs?.map((p) => <option key={p.id}>{p.title}</option>)}
                <option>Custom Matrix Proposal</option>
              </select>
              <textarea name="message" required minLength={5} rows={5} placeholder="Your Objectives" className="input sm:col-span-2 resize-none" />
              {err && <div className="sm:col-span-2"><Alert>{err}</Alert></div>}
              <button disabled={state === 'busy'} className="btn-navy sm:col-span-2">{state === 'busy' ? <Spinner /> : <><Send size={14} /> Send request</>}</button>
            </form>
          )}
        </div>
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-[1.75rem] bg-navy text-white p-8 space-y-5">
            <p className="label text-orange">Direct Channels</p>
            {settings.email && <a href={`mailto:${settings.email}`} className="flex gap-3 items-center font-bold hover:text-orange"><Mail size={18} className="text-orange" />{settings.email}</a>}
            {settings.phone && <a href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`} className="flex gap-3 items-center font-bold hover:text-orange"><Phone size={18} className="text-orange" />{settings.phone}</a>}
            {settings.hours && <p className="flex gap-3 items-start text-white/70 text-sm font-semibold"><Clock size={18} className="text-orange shrink-0" />{settings.hours}</p>}
          </div>
          <div className="card p-8 space-y-4">
            <p className="label text-orange">Primary Hubs</p>
            {locations?.map((l) => (
              <p key={l.id} className="flex gap-3 font-bold"><MapPin size={18} className="text-orange shrink-0" /><span>{l.name}{l.city && <span className="block text-sm text-navy/50 font-semibold">{l.city}</span>}</span></p>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export function NotFound() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-24 text-center">
      <p className="text-[10rem] font-black tracking-tighter leading-none text-orange">OUT.</p>
      <p className="text-xl font-bold mt-4">This page landed outside the lines.</p>
      <Link to="/" className="btn-navy mt-8">Back to home</Link>
    </div>
  );
}
