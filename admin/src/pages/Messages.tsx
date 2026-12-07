import { Mail, MailOpen, Reply, Trash2 } from 'lucide-react';
import { api, dateTime } from '../api';
import { Empty, ErrorBox, PageTitle, Spinner, useAction, useData } from '../components/ui';

interface Msg { id: string; name: string; email: string; phone: string | null; level: string | null; program: string | null; message: string; read: boolean; createdAt: string }

export default function Messages() {
  const list = useData<Msg[]>('/admin/messages');
  const { busy, error, run } = useAction();
  const act = async (fn: () => Promise<unknown>) => { if (await run(fn) !== undefined) list.reload(); };
  const unread = list.data?.filter((m) => !m.read).length ?? 0;

  return (
    <>
      <PageTitle title="Messages" sub={`${unread} non lu(s) — formulaire de contact du site`} />
      <ErrorBox>{error}</ErrorBox>
      {!list.data ? <Spinner /> : list.data.length ? (
        <div className="space-y-3 mt-2">
          {list.data.map((m) => (
            <div key={m.id} className={`card p-6 ${m.read ? 'opacity-70' : 'ring-2 ring-orange/30'}`}>
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <p className="font-black text-lg flex items-center gap-2">{!m.read && <span className="w-2 h-2 rounded-full bg-orange" />}{m.name}</p>
                  <p className="text-xs font-semibold text-navy/50">{m.email}{m.phone && ` · ${m.phone}`} · {dateTime(m.createdAt)}</p>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {m.level && <span className="text-[10px] font-black uppercase tracking-widest bg-court px-2.5 py-1 rounded-full">{m.level}</span>}
                  {m.program && <span className="text-[10px] font-black uppercase tracking-widest bg-orange/10 text-orange px-2.5 py-1 rounded-full">{m.program}</span>}
                </div>
              </div>
              <p className="mt-4 whitespace-pre-line text-navy/80">{m.message}</p>
              <div className="flex gap-2 mt-4">
                <a href={`mailto:${m.email}?subject=${encodeURIComponent('Tennis 4 All — your request')}`} onClick={() => !m.read && api(`/admin/messages/${m.id}`, { method: 'PATCH', body: { read: true } }).then(list.reload)} className="btn-sm"><Reply size={12} /> Répondre</a>
                <button disabled={busy} onClick={() => act(() => api(`/admin/messages/${m.id}`, { method: 'PATCH', body: { read: !m.read } }))} className="btn-sm">{m.read ? <><Mail size={12} /> Non lu</> : <><MailOpen size={12} /> Lu</>}</button>
                <button disabled={busy} onClick={() => confirm('Supprimer ce message ?') && act(() => api(`/admin/messages/${m.id}`, { method: 'DELETE' }))} className="btn-sm !text-red-600"><Trash2 size={12} /></button>
              </div>
            </div>
          ))}
        </div>
      ) : <Empty>Aucun message pour l'instant.</Empty>}
    </>
  );
}
