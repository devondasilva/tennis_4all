import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Clock, Gauge, Users } from 'lucide-react';
import { levelLabel, money, type Program } from '../lib/api';

export default function ProgramCard({ p, compact = false }: { p: Program; compact?: boolean }) {
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="card p-7 flex flex-col group hover:-translate-y-1 hover:shadow-xl hover:shadow-navy/5 transition-all duration-300"
    >
      <div className="flex justify-between items-start">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white" style={{ backgroundColor: p.color }}>
          <Users size={22} />
        </div>
        {p.badge && <span className="label !tracking-widest bg-orange/10 text-orange px-3 py-1.5 rounded-full">{p.badge}</span>}
      </div>
      <p className="label text-navy/40 mt-6">{p.tagline}</p>
      <h3 className="text-2xl font-black tracking-tighter mt-1">{p.title}</h3>
      {!compact && <p className="text-navy/60 mt-3 text-sm leading-relaxed">{p.description}</p>}

      <div className="flex flex-wrap gap-x-4 gap-y-2 mt-5 text-xs font-bold text-navy/60">
        <span className="flex items-center gap-1.5"><Clock size={13} className="text-orange" />{p.durationLabel}</span>
        <span className="flex items-center gap-1.5"><Gauge size={13} className="text-orange" />{p.intensity}</span>
        <span className="flex items-center gap-1.5"><Users size={13} className="text-orange" />{p.capacity === 1 ? '1-on-1' : `Max ${p.capacity}`}</span>
      </div>

      {!compact && (
        <ul className="mt-5 space-y-2">
          {p.features.map((f) => (
            <li key={f} className="flex gap-2 text-sm font-semibold"><CheckCircle2 size={16} className="text-orange shrink-0 mt-0.5" />{f}</li>
          ))}
        </ul>
      )}

      <div className="mt-auto pt-7 flex items-end justify-between">
        <div>
          <p className="text-3xl font-black tracking-tighter">{money(p.priceCents)}</p>
          <p className="label text-navy/40">per session · {levelLabel[p.level]}</p>
        </div>
        <Link to={`/book?program=${p.slug}`} className="w-12 h-12 rounded-full bg-navy text-white flex items-center justify-center group-hover:bg-orange transition-colors" aria-label={`Book ${p.title}`}>
          <ArrowRight size={18} />
        </Link>
      </div>
    </motion.article>
  );
}
