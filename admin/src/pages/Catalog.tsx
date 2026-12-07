import { useState, type FormEvent } from 'react';
import { Archive, Pencil, Plus } from 'lucide-react';
import { api, LEVEL_FR, money } from '../api';
import { ErrorBox, Field, Modal, PageTitle, Spinner, useAction, useData } from '../components/ui';

interface Program { id: string; slug: string; title: string; tagline: string; description: string; durationMin: number; durationLabel: string; intensity: string; priceCents: number; badge: string | null; features: string[]; level: string; capacity: number; color: string; active: boolean; sortOrder: number }
interface Pack { id: string; name: string; description: string | null; sessions: number; priceCents: number; validityDays: number; active: boolean; programId: string; program: { title: string } }
interface Loc { id: string; name: string; address: string | null; city: string | null; active: boolean }

type Tab = 'programs' | 'packages' | 'locations';
const dollars = (v: string) => Math.round(parseFloat(v.replace(',', '.')) * 100);
const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function Catalog({ isAdmin }: { isAdmin: boolean }) {
  const [tab, setTab] = useState<Tab>('programs');
  const programs = useData<Program[]>('/admin/programs');
  const packs = useData<Pack[]>('/admin/packages');
  const locs = useData<Loc[]>('/admin/locations');
  const [edit, setEdit] = useState<{ tab: Tab; item: any | null } | null>(null);
  const { busy, error, run } = useAction();

  const reloadAll = () => { programs.reload(); packs.reload(); locs.reload(); };
  const remove = async (path: string) => {
    if (!confirm('Delete? (If it is already in use, it will only be archived and hidden from the site.)')) return;
    const r = await run(() => api<{ archived?: boolean }>(path, { method: 'DELETE' }));
    if (r) reloadAll();
  };

  const tabs: { id: Tab; label: string }[] = [{ id: 'programs', label: 'Programs' }, { id: 'packages', label: 'Session packages' }, { id: 'locations', label: 'Locations / courts' }];

  return (
    <>
      <PageTitle title="Programs & packages" sub="What your clients see and buy on the site">
        {isAdmin && <button onClick={() => setEdit({ tab, item: null })} className="btn-orange !py-2.5"><Plus size={14} /> Add</button>}
      </PageTitle>
      <div className="flex gap-2 mb-5">
        {tabs.map((t) => <button key={t.id} onClick={() => setTab(t.id)} className={`px-4 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${tab === t.id ? 'bg-navy text-white border-navy' : 'bg-white border-gray-200'}`}>{t.label}</button>)}
      </div>
      <ErrorBox>{error}</ErrorBox>

      {tab === 'programs' && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4 mt-2">
          {programs.data?.map((p) => (
            <div key={p.id} className={`card p-6 ${p.active ? '' : 'opacity-50'}`}>
              <div className="flex justify-between items-start">
                <span className="w-10 h-10 rounded-xl" style={{ backgroundColor: p.color }} />
                {!p.active && <span className="text-[10px] font-black uppercase tracking-widest bg-gray-100 px-2 py-1 rounded-full">Archived</span>}
              </div>
              <p className="text-xl font-black tracking-tight mt-4">{p.title}</p>
              <p className="text-sm text-navy/50 font-semibold">{p.tagline}</p>
              <p className="text-sm font-bold mt-3">{money(p.priceCents)} · {p.durationLabel} · {p.capacity === 1 ? 'private' : `${p.capacity} spots`} · {LEVEL_FR[p.level]}</p>
              {isAdmin && (
                <div className="flex gap-2 mt-4">
                  <button onClick={() => setEdit({ tab: 'programs', item: p })} className="btn-sm"><Pencil size={12} /> Edit</button>
                  {p.active && <button disabled={busy} onClick={() => remove(`/admin/programs/${p.id}`)} className="btn-sm"><Archive size={12} /> Remove</button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'packages' && (
        <div className="card overflow-x-auto mt-2">
          <table className="w-full">
            <thead><tr><th className="th">Package</th><th className="th">Program</th><th className="th text-right">Sessions</th><th className="th text-right">Price</th><th className="th text-right">Price / session</th><th className="th">Valid for</th><th className="th" /></tr></thead>
            <tbody>
              {packs.data?.map((p) => (
                <tr key={p.id} className={p.active ? '' : 'opacity-50'}>
                  <td className="td font-bold">{p.name}{!p.active && ' (archived)'}</td>
                  <td className="td">{p.program.title}</td>
                  <td className="td text-right font-bold">{p.sessions}</td>
                  <td className="td text-right font-black">{money(p.priceCents)}</td>
                  <td className="td text-right">{money(Math.round(p.priceCents / p.sessions))}</td>
                  <td className="td">{p.validityDays} days</td>
                  <td className="td text-right whitespace-nowrap">{isAdmin && <><button onClick={() => setEdit({ tab: 'packages', item: p })} className="btn-sm"><Pencil size={12} /></button> {p.active && <button onClick={() => remove(`/admin/packages/${p.id}`)} className="btn-sm"><Archive size={12} /></button>}</>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'locations' && (
        <div className="grid md:grid-cols-3 gap-4 mt-2">
          {locs.data?.map((l) => (
            <div key={l.id} className={`card p-6 ${l.active ? '' : 'opacity-50'}`}>
              <p className="text-lg font-black">{l.name}</p>
              <p className="text-sm text-navy/50 font-semibold">{[l.address, l.city].filter(Boolean).join(', ') || '—'}</p>
              {isAdmin && <div className="flex gap-2 mt-4"><button onClick={() => setEdit({ tab: 'locations', item: l })} className="btn-sm"><Pencil size={12} /> Edit</button>{l.active && <button onClick={() => remove(`/admin/locations/${l.id}`)} className="btn-sm"><Archive size={12} /> Remove</button>}</div>}
            </div>
          ))}
        </div>
      )}

      {edit && <Editor edit={edit} programs={programs.data ?? []} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reloadAll(); }} />}
      {(programs.loading && !programs.data) && <Spinner />}
    </>
  );
}

function Editor({ edit, programs, onClose, onDone }: { edit: { tab: Tab; item: any | null }; programs: Program[]; onClose: () => void; onDone: () => void }) {
  const { busy, error, run } = useAction();
  const it = edit.item;
  const isNew = !it;
  const base = `/admin/${edit.tab}`;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    let body: Record<string, unknown>;
    if (edit.tab === 'programs') {
      body = {
        title: f.title, slug: f.slug || slugify(f.title), tagline: f.tagline, description: f.description, durationMin: Number(f.durationMin), durationLabel: f.durationLabel,
        intensity: f.intensity, priceCents: dollars(f.price), badge: f.badge || null, features: f.features.split('\n').map((x) => x.trim()).filter(Boolean),
        level: f.level, capacity: Number(f.capacity), color: f.color, sortOrder: Number(f.sortOrder || 0), active: f.active === 'on',
      };
    } else if (edit.tab === 'packages') {
      body = { name: f.name, description: f.description || null, programId: f.programId, sessions: Number(f.sessions), priceCents: dollars(f.price), validityDays: Number(f.validityDays), active: f.active === 'on' };
    } else {
      body = { name: f.name, address: f.address || null, city: f.city || null, active: f.active === 'on' };
    }
    const r = await run(() => api(isNew ? base : `${base}/${it.id}`, { method: isNew ? 'POST' : 'PATCH', body }));
    if (r) onDone();
  };

  const activeBox = <label className="flex items-center gap-2 text-sm font-bold col-span-2"><input type="checkbox" name="active" defaultChecked={it?.active ?? true} className="w-4 h-4 accent-orange" /> Visible on the site</label>;
  const title = { programs: 'program', packages: 'package', locations: 'location' }[edit.tab];

  return (
    <Modal open onClose={onClose} title={`${isNew ? 'New' : 'Edit'} ${title}`} wide={edit.tab === 'programs'}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-3">
        {edit.tab === 'programs' && <>
          <Field label="Title"><input name="title" required defaultValue={it?.title} className="input" /></Field>
          <Field label="Tagline"><input name="tagline" defaultValue={it?.tagline} className="input" /></Field>
          <Field label="Description" className="col-span-2"><textarea name="description" rows={3} defaultValue={it?.description} className="input resize-none" /></Field>
          <Field label="Price per session ($)"><input name="price" required inputMode="decimal" defaultValue={it ? (it.priceCents / 100).toFixed(2) : ''} className="input" /></Field>
          <Field label="Spots per time slot"><input name="capacity" type="number" min={1} required defaultValue={it?.capacity ?? 1} className="input" /></Field>
          <Field label="Duration (minutes)"><input name="durationMin" type="number" min={15} required defaultValue={it?.durationMin ?? 60} className="input" /></Field>
          <Field label="Displayed duration"><input name="durationLabel" required defaultValue={it?.durationLabel ?? '60 Mins'} className="input" /></Field>
          <Field label="Intensity"><input name="intensity" defaultValue={it?.intensity ?? 'Medium'} className="input" /></Field>
          <Field label="Level"><select name="level" defaultValue={it?.level ?? 'ALL'} className="input">{Object.entries(LEVEL_FR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Badge (optional)"><input name="badge" defaultValue={it?.badge ?? ''} className="input" placeholder="Most Popular" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Color"><input name="color" type="color" defaultValue={it?.color ?? '#073743'} className="input !p-1 h-[46px]" /></Field>
            <Field label="Order"><input name="sortOrder" type="number" defaultValue={it?.sortOrder ?? 0} className="input" /></Field>
          </div>
          <Field label="Highlights (one per line)" className="col-span-2"><textarea name="features" rows={3} defaultValue={it?.features?.join('\n')} className="input resize-none" /></Field>
          <Field label="Web address (slug)" className="col-span-2"><input name="slug" defaultValue={it?.slug} className="input" placeholder="generated from the title" /></Field>
          {activeBox}
        </>}
        {edit.tab === 'packages' && <>
          <Field label="Package name" className="col-span-2"><input name="name" required defaultValue={it?.name} className="input" /></Field>
          <Field label="Program" className="col-span-2"><select name="programId" defaultValue={it?.programId} className="input">{programs.map((p) => <option key={p.id} value={p.id}>{p.title} ({money(p.priceCents)}/session)</option>)}</select></Field>
          <Field label="Number of sessions"><input name="sessions" type="number" min={1} required defaultValue={it?.sessions ?? 5} className="input" /></Field>
          <Field label="Total price ($)"><input name="price" required inputMode="decimal" defaultValue={it ? (it.priceCents / 100).toFixed(2) : ''} className="input" /></Field>
          <Field label="Valid for (days)"><input name="validityDays" type="number" min={1} required defaultValue={it?.validityDays ?? 90} className="input" /></Field>
          <Field label="Description"><input name="description" defaultValue={it?.description ?? ''} className="input" /></Field>
          {activeBox}
        </>}
        {edit.tab === 'locations' && <>
          <Field label="Last name" className="col-span-2"><input name="name" required defaultValue={it?.name} className="input" /></Field>
          <Field label="Address"><input name="address" defaultValue={it?.address ?? ''} className="input" /></Field>
          <Field label="City"><input name="city" defaultValue={it?.city ?? ''} className="input" /></Field>
          {activeBox}
        </>}
        <div className="col-span-2 space-y-3 pt-2"><ErrorBox>{error}</ErrorBox><button disabled={busy} className="btn-orange w-full">{busy ? <Spinner /> : 'Save'}</button></div>
      </form>
    </Modal>
  );
}
