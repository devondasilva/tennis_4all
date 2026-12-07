import { Link } from 'react-router-dom';
import { CalendarCheck, DollarSign, Gauge, Mail, Users } from 'lucide-react';
import { money, PROVIDER_FR, time } from '../api';
import { PageTitle, Spinner, Status, useData } from '../components/ui';

interface Stats {
  revenueMonthCents: number; clients: number; newClients: number; upcomingBookings: number; occupancy7: number; unreadMessages: number;
  revenue30: { date: string; cents: number }[];
  recentOrders: { id: string; description: string; amountCents: number; provider: string; status: string; paidAt: string; user: { firstName: string; lastName: string } }[];
  today: { id: string; startsAt: string; endsAt: string; capacity: number; program: { title: string; color: string }; location: { name: string } | null; bookings: { id: string; user: { firstName: string; lastName: string } }[] }[];
}

function RevenueChart({ data }: { data: Stats['revenue30'] }) {
  const max = Math.max(...data.map((d) => d.cents), 1);
  const total = data.reduce((a, d) => a + d.cents, 0);
  return (
    <div className="card p-6">
      <div className="flex justify-between items-baseline">
        <p className="label text-navy/40">Revenus — 30 derniers jours</p>
        <p className="text-2xl font-black tracking-tighter">{money(total)}</p>
      </div>
      <div className="mt-6 h-44 flex items-end gap-1" role="img" aria-label="Revenus par jour">
        {data.map((d) => (
          <div key={d.date} className="flex-1 group relative h-full flex items-end">
            <div className={`w-full rounded-t-md transition-colors ${d.cents ? 'bg-orange group-hover:bg-navy' : 'bg-gray-100'}`} style={{ height: `${Math.max(3, (d.cents / max) * 100)}%` }} />
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block bg-navy text-white text-[10px] font-bold rounded px-2 py-1 whitespace-nowrap z-10">
              {new Date(d.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · {money(d.cents)}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-between mt-2 text-[10px] font-bold text-navy/40">
        <span>{new Date(data[0].date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span><span>Aujourd'hui</span>
      </div>
    </div>
  );
}

export default function Overview() {
  const { data: s, loading } = useData<Stats>('/admin/stats');
  if (!s) return <div className="py-20 flex justify-center">{loading && <Spinner />}</div>;

  const cards = [
    { label: 'Revenus du mois', value: money(s.revenueMonthCents), icon: DollarSign, to: '/payments' },
    { label: 'Réservations (7 j)', value: s.upcomingBookings, icon: CalendarCheck, to: '/planning' },
    { label: 'Taux de remplissage (7 j)', value: `${s.occupancy7}%`, icon: Gauge, to: '/planning' },
    { label: 'Clients', value: s.clients, sub: `+${s.newClients} ce mois`, icon: Users, to: '/clients' },
  ];

  return (
    <>
      <PageTitle title="Vue d'ensemble" sub={new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
        {s.unreadMessages > 0 && <Link to="/messages" className="btn-orange !py-2.5"><Mail size={14} /> {s.unreadMessages} message(s) non lu(s)</Link>}
      </PageTitle>

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => (
          <Link to={c.to} key={c.label} className="card p-6 hover:-translate-y-0.5 transition-transform">
            <div className="flex justify-between"><p className="label text-navy/40">{c.label}</p><c.icon size={18} className="text-orange" /></div>
            <p className="text-4xl font-black tracking-tighter mt-3">{c.value}</p>
            {c.sub && <p className="text-xs font-bold text-emerald-600 mt-1">{c.sub}</p>}
          </Link>
        ))}
      </div>

      <div className="grid xl:grid-cols-5 gap-4 mt-4">
        <div className="xl:col-span-3"><RevenueChart data={s.revenue30} /></div>
        <div className="xl:col-span-2 card p-6">
          <p className="label text-navy/40 mb-4">Séances d'aujourd'hui</p>
          {s.today.length ? (
            <div className="space-y-3">
              {s.today.map((sl) => (
                <div key={sl.id} className="flex gap-3">
                  <div className="w-1 rounded-full" style={{ backgroundColor: sl.program.color }} />
                  <div className="flex-1">
                    <div className="flex justify-between"><p className="font-black">{time(sl.startsAt)} · {sl.program.title}</p><p className="text-xs font-bold text-navy/50">{sl.bookings.length}/{sl.capacity}</p></div>
                    <p className="text-xs font-semibold text-navy/50">{sl.bookings.map((b) => `${b.user.firstName} ${b.user.lastName}`).join(', ') || 'Aucun inscrit'}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="text-navy/40 font-semibold">Aucune séance aujourd'hui.</p>}
        </div>
      </div>

      <div className="card mt-4 overflow-hidden">
        <p className="label text-navy/40 p-6 pb-3">Derniers paiements</p>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Client</th><th className="th">Description</th><th className="th">Moyen</th><th className="th">Statut</th><th className="th text-right">Montant</th></tr></thead>
            <tbody>
              {s.recentOrders.map((o) => (
                <tr key={o.id}>
                  <td className="td font-bold whitespace-nowrap">{o.user.firstName} {o.user.lastName}</td>
                  <td className="td text-navy/70">{o.description}</td>
                  <td className="td whitespace-nowrap">{PROVIDER_FR[o.provider]}</td>
                  <td className="td"><Status s={o.status} /></td>
                  <td className="td text-right font-black">{money(o.amountCents)}</td>
                </tr>
              ))}
              {!s.recentOrders.length && <tr><td colSpan={5} className="td text-center text-navy/40 py-8">Aucun paiement pour l'instant</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
