import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Logo } from './ui';
import { useApp } from '../lib/store';

export default function Footer() {
  const { settings } = useApp();
  return (
    <footer className="bg-navy text-white mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid gap-12 md:grid-cols-4">
        <div className="md:col-span-2 space-y-5">
          <Logo light />
          <p className="text-white/60 max-w-sm text-sm leading-relaxed">
            Coaching for every age and every level. Book your session online and pay by debit card, Cash App or PayPal.
          </p>
          <div className="flex gap-2 flex-wrap">
            {['Visa / Debit', 'Cash App Pay', 'PayPal', 'Apple Pay'].map((m) => (
              <span key={m} className="label !tracking-widest text-white/70 border border-white/15 rounded-full px-3 py-1.5">{m}</span>
            ))}
          </div>
        </div>
        <div>
          <p className="label text-orange mb-5">Programs</p>
          <ul className="space-y-3 text-sm font-semibold text-white/80">
            <li><Link to="/programs" className="hover:text-orange">Private Coaching</Link></li>
            <li><Link to="/programs" className="hover:text-orange">Group Clinics</Link></li>
            <li><Link to="/programs" className="hover:text-orange">High-Energy Cardio Tennis</Link></li>
            <li><Link to="/packages" className="hover:text-orange">Session Packages</Link></li>
          </ul>
        </div>
        <div>
          <p className="label text-orange mb-5">Get in Touch_</p>
          <ul className="space-y-3 text-sm font-semibold text-white/80">
            {settings.email && <li className="flex gap-2 items-center"><Mail size={14} className="text-orange" /> <a href={`mailto:${settings.email}`} className="hover:text-orange">{settings.email}</a></li>}
            {settings.phone && <li className="flex gap-2 items-center"><Phone size={14} className="text-orange" /> <a href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`} className="hover:text-orange">{settings.phone}</a></li>}
            <li className="flex gap-2 items-center"><MapPin size={14} className="text-orange" /> <Link to="/contact" className="hover:text-orange">Our courts</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="max-w-7xl mx-auto px-4 sm:px-6 py-6 label !tracking-widest text-white/40">© {new Date().getFullYear()} {settings.siteName ?? 'Tennis 4 All'} — All rights reserved</p>
      </div>
    </footer>
  );
}
