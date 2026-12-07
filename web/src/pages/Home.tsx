import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarCheck, CreditCard, Gauge, ShieldCheck, Target, Trophy, Users } from 'lucide-react';
import { useApp, useFetch } from '../lib/store';
import { money, type Package, type Program } from '../lib/api';
import ProgramCard from '../components/ProgramCard';

const fade = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.1 }, transition: { duration: 0.6 } };

export default function Home() {
  const { settings } = useApp();
  const { data: programs } = useFetch<Program[]>('/programs');
  const { data: packages } = useFetch<Package[]>('/packages');
  const intro = packages?.[0];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-20 grid lg:grid-cols-12 gap-10 items-center">
          <motion.div className="lg:col-span-7" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <p className="label text-orange mb-6 flex items-center gap-3"><span className="w-8 h-px bg-orange" /> Season {new Date().getFullYear()} — All Ages & Levels Welcome</p>
            <h1 className="text-6xl sm:text-7xl xl:text-[6.5rem] font-black tracking-tighter leading-[0.85]">
              {(settings.heroTitle ?? 'BUILD CHAMPIONS.').split(' ').map((w, i, a) => (
                <span key={i} className={i === a.length - 1 ? 'text-orange' : ''}>{w} </span>
              ))}
            </h1>
            <p className="mt-8 text-lg sm:text-xl text-navy/60 font-medium max-w-xl">{settings.heroSubtitle}</p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link to="/book" className="btn-orange !py-4 !px-8"><CalendarCheck size={16} /> Book a session</Link>
              <Link to="/programs" className="btn-ghost !py-4 !px-8">Explore programs <ArrowRight size={16} /></Link>
            </div>
            <div className="mt-12 flex gap-10">
              <div><p className="text-4xl font-black tracking-tighter">{settings.yearsCoaching ?? '12+'}</p><p className="label text-navy/40 mt-1">Years Pro Coaching</p></div>
              <div><p className="text-4xl font-black tracking-tighter">{settings.playersCoached ?? '850+'}</p><p className="label text-navy/40 mt-1">Players Accelerated</p></div>
              <div><p className="text-4xl font-black tracking-tighter">7/7</p><p className="label text-navy/40 mt-1">Availability</p></div>
            </div>
          </motion.div>

          {/* Visuel court */}
          <motion.div className="lg:col-span-5" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.15 }}>
            <div className="relative aspect-[4/5] rounded-[2.5rem] bg-navy overflow-hidden shadow-2xl shadow-navy/30">
              <svg viewBox="0 0 400 500" className="absolute inset-0 w-full h-full" aria-hidden>
                <rect x="40" y="40" width="320" height="420" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="3" />
                <line x1="80" y1="40" x2="80" y2="460" stroke="rgba(255,255,255,.25)" strokeWidth="2" />
                <line x1="320" y1="40" x2="320" y2="460" stroke="rgba(255,255,255,.25)" strokeWidth="2" />
                <line x1="80" y1="150" x2="320" y2="150" stroke="rgba(255,255,255,.25)" strokeWidth="2" />
                <line x1="80" y1="350" x2="320" y2="350" stroke="rgba(255,255,255,.25)" strokeWidth="2" />
                <line x1="200" y1="150" x2="200" y2="350" stroke="rgba(255,255,255,.25)" strokeWidth="2" />
                <line x1="30" y1="250" x2="370" y2="250" stroke="#f7921e" strokeWidth="5" />
              </svg>
              <motion.div className="absolute w-16 h-16 rounded-full bg-orange shadow-[0_0_60px_rgba(247,146,30,.7)]" animate={{ x: [60, 260, 120, 60], y: [80, 180, 360, 80] }} transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }} />
              <div className="absolute bottom-6 left-6 right-6 bg-white rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <p className="label text-navy/40">{intro ? intro.name : 'Introductory Package'}</p>
                  <p className="text-2xl font-black tracking-tighter">{intro ? `${intro.sessions}-Session Pack` : '3-Session Pack'}</p>
                </div>
                <Link to="/packages" className="text-right">
                  <p className="text-3xl font-black text-orange tracking-tighter">{intro ? money(intro.priceCents) : ''}</p>
                  <p className="label text-navy/40">Buy now →</p>
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* PILIERS */}
      <section className="bg-navy text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-24">
          <motion.div {...fade}>
            <p className="label text-orange mb-4">Our Framework</p>
            <h2 className="text-5xl sm:text-6xl font-black tracking-tighter">The Three Pillars.</h2>
          </motion.div>
          <div className="grid md:grid-cols-3 gap-6 mt-14">
            {[
              { icon: Target, t: 'Technique', d: 'Biomechanics-first coaching with video review so every stroke becomes repeatable under pressure.' },
              { icon: Gauge, t: 'Movement', d: 'Footwork patterns, split-step timing and court coverage drills that make you faster to every ball.' },
              { icon: Trophy, t: 'Match IQ', d: 'Patterns of play, point construction and mental routines to win the points that matter.' },
            ].map((p, i) => (
              <motion.div key={p.t} {...fade} transition={{ duration: 0.6, delay: i * 0.1 }} className="rounded-[1.75rem] border border-white/10 bg-white/5 p-8">
                <p.icon className="text-orange" size={28} />
                <p className="mt-6 text-2xl font-black tracking-tight">{p.t}</p>
                <p className="mt-3 text-white/60">{p.d}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* PROGRAMMES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-24">
        <div className="flex flex-wrap items-end justify-between gap-6 mb-12">
          <motion.div {...fade}>
            <p className="label text-orange mb-4">Choose Your Pathway</p>
            <h2 className="text-5xl sm:text-6xl font-black tracking-tighter">On-Court Programs.</h2>
          </motion.div>
          <Link to="/programs" className="btn-ghost">All programs <ArrowRight size={14} /></Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {programs?.map((p) => <ProgramCard key={p.id} p={p} compact />)}
        </div>
      </section>

      {/* COMMENT ÇA MARCHE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="card p-8 sm:p-14 grid lg:grid-cols-4 gap-10">
          <div>
            <p className="label text-orange mb-4">How it works</p>
            <h2 className="text-4xl font-black tracking-tighter">Book in 60 seconds.</h2>
          </div>
          {[
            { icon: Users, t: '1. Pick a program', d: 'Private, group clinic, cardio or weekend camp.' },
            { icon: CalendarCheck, t: '2. Choose a slot', d: 'Live availability, 7 days a week, at our courts.' },
            { icon: CreditCard, t: '3. Pay your way', d: 'Debit card, Cash App Pay, PayPal — or use your package.' },
          ].map((s) => (
            <div key={s.t}>
              <div className="w-12 h-12 rounded-2xl bg-orange/10 text-orange flex items-center justify-center"><s.icon size={22} /></div>
              <p className="mt-5 text-xl font-black tracking-tight">{s.t}</p>
              <p className="mt-2 text-navy/60">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-24">
        <div className="rounded-[2.5rem] bg-orange p-10 sm:p-16 text-white flex flex-col lg:flex-row gap-8 lg:items-center justify-between">
          <div>
            <h2 className="text-4xl sm:text-6xl font-black tracking-tighter leading-[0.9]">READY TO WRITE YOUR NEXT CHAPTER?</h2>
            <p className="mt-4 text-white/80 font-medium flex items-center gap-2"><ShieldCheck size={18} /> Secure checkout · Free cancellation up to 24 h before</p>
          </div>
          <Link to="/book" className="btn bg-white text-navy hover:bg-navy hover:text-white !py-5 !px-10 shrink-0">Book your court time <ArrowRight size={16} /></Link>
        </div>
      </section>
    </>
  );
}
