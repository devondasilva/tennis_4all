import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowRight, CalendarCheck, LogIn, Menu, User as UserIcon, X } from 'lucide-react';
import { Logo } from './ui';
import { useApp } from '../lib/store';

const links = [
  { name: 'Programs', to: '/programs' },
  { name: 'Book', to: '/book' },
  { name: 'Packages', to: '/packages' },
  { name: 'About', to: '/about' },
  { name: 'Contact', to: '/contact' },
];

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { user, openAuth, settings } = useApp();
  const loc = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; }, [open]);

  return (
    <>
      {settings.announcement && (
        <div className="bg-orange text-white text-center text-[11px] font-black uppercase tracking-widest py-2 px-4">{settings.announcement}</div>
      )}
      <nav className={`sticky top-0 w-full z-[200] transition-all duration-500 ${scrolled || open ? 'py-3 bg-white shadow-md border-b border-gray-100' : 'py-5 bg-court'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex justify-between items-center">
          <div className="z-[210]"><Logo /></div>

          <div className="hidden lg:flex items-center gap-6 bg-black/5 px-6 py-2.5 rounded-full border border-black/5">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `label !tracking-widest transition-all hover:text-orange ${isActive ? 'text-orange' : 'text-navy'}`}>
                {l.name}
              </NavLink>
            ))}
          </div>

          <div className="flex items-center gap-3 z-[210]">
            <Link to="/book" className="hidden md:flex btn-orange !px-5 !py-2.5 !text-[10px]">
              <CalendarCheck size={14} /> Book Now
            </Link>
            {user ? (
              <Link to="/account" className="hidden sm:flex btn-navy !px-5 !py-2.5 !text-[10px]">
                <UserIcon size={14} /> {user.firstName}
              </Link>
            ) : (
              <button onClick={() => openAuth()} className="hidden sm:flex btn-navy !px-5 !py-2.5 !text-[10px]">
                <LogIn size={14} /> Portal
              </button>
            )}
            <button onClick={() => setOpen(!open)} className={`flex lg:hidden w-10 h-10 items-center justify-center rounded-lg ${open ? '' : 'bg-navy'}`} aria-label="Menu">
              {open ? <X size={26} className="text-white" strokeWidth={2.5} /> : <Menu size={24} color="white" strokeWidth={2.5} />}
            </button>
          </div>
        </div>

        <div className={`fixed inset-0 bg-navy z-[205] transition-transform duration-500 lg:hidden flex flex-col justify-between pt-28 pb-12 px-6 sm:px-12 ${open ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="flex flex-col gap-5 justify-center flex-1">
            <p className="label text-orange/60 !tracking-[0.5em]">Navigation</p>
            {links.map((l, i) => (
              <Link key={l.to} to={l.to} className={`text-4xl sm:text-5xl font-black text-white tracking-tighter hover:text-orange transition-all ${open ? 'translate-x-0 opacity-100' : 'translate-x-10 opacity-0'}`} style={{ transitionDelay: open ? `${i * 60}ms` : '0ms' }}>
                {l.name}
              </Link>
            ))}
            {user ? (
              <Link to="/account" className="text-3xl font-black text-orange flex items-center gap-3 mt-4">My Account <UserIcon size={24} /></Link>
            ) : (
              <button onClick={() => { setOpen(false); openAuth(); }} className="text-3xl font-black text-orange flex items-center gap-3 mt-4 text-left">Client Portal <LogIn size={24} /></button>
            )}
          </div>
          <div className="space-y-4">
            <div className="h-px w-full bg-white/10" />
            <Link to="/book" className="text-lg font-black text-orange flex items-center gap-3 group pt-2">
              Book Court Time <ArrowRight size={18} className="group-hover:translate-x-2 transition-transform" />
            </Link>
          </div>
        </div>
      </nav>
    </>
  );
}
