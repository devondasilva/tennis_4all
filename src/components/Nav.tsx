import React, { useState, useEffect } from 'react';
import { X, ArrowRight, User, Lock, LogIn, Menu } from 'lucide-react';
import log from '../assets/images/log.png';
import log2 from '../assets/images/log2.png';

const Nav: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [showLogin, setShowLogin] = useState(false);

  const tennisOrange = "#f7921e";
  const tennisNavy = "#073743";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = (isOpen || showLogin) ? 'hidden' : 'unset';
  }, [isOpen, showLogin]);

  const links = [
    { name: 'Programs', href: 'programs' },
    { name: 'About Me', href: 'about' },
    { name: 'Contact', href: 'contact' }
  ];

  return (
    <>
      <nav 
        className={`fixed top-0 left-0 w-full z-[200] transition-all duration-500 ${
          isScrolled || isOpen 
            ? 'py-3 bg-white shadow-md border-b border-gray-100' 
            : 'py-5 bg-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex justify-between items-center">
          
          {/* --- LOGO --- */}
          <div className="flex items-center z-[210]">
            <a href="/" className="flex items-center gap-2 group">
              {/* Grand écran : log (Masqué sur mobile, visible à partir de sm) */}
              <img 
                src={log} 
                alt="Florida Tennis Academy" 
                className="hidden sm:block w-24 md:w-28 h-auto transition-all" 
              />
              {/* Petit écran : log2 (Visible par défaut sur mobile, masqué à partir de sm) */}
              <img 
                src={log2} 
                alt="Florida Tennis Academy" 
                className="block sm:hidden w-24 h-auto transition-all" 
              />
            </a>
          </div>

          {/* --- DESKTOP MENU --- */}
          <div className="hidden lg:flex items-center gap-6 bg-black/5 px-6 py-2 rounded-full backdrop-blur-sm border border-black/5">
            {links.map((link) => (
              <a 
                key={link.name}
                href={link.href}
                className="text-[10px] font-black uppercase tracking-widest text-[#073743] hover:text-[#f7921e] transition-all"
              >
                {link.name}
              </a>
            ))}
          </div>

          {/* --- ACTIONS & BURGER --- */}
          <div className="flex items-center gap-3 z-[210]">
            {/* Portal Button (Visible sur Desktop et Tablettes) */}
            <button 
              onClick={() => setShowLogin(true)}
              className="hidden sm:flex items-center gap-2 px-5 py-2.5 rounded-lg text-white text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-110 active:scale-95 shadow-sm"
              style={{ backgroundColor: isOpen ? tennisOrange : tennisNavy }}
            >
              <LogIn size={14} /> Portal
            </button>
            
            {/* Hamburger Button */}
            <button 
              onClick={() => setIsOpen(!isOpen)}
              className="flex lg:hidden w-10 h-10 items-center justify-center rounded-lg transition-all"
              style={{ backgroundColor: isOpen ? 'transparent' : tennisNavy }}
              aria-label="Toggle Menu"
            >
              {isOpen ? (
                <X size={26} color={tennisNavy} strokeWidth={2.5} />
              ) : (
                <Menu size={24} color="white" strokeWidth={2.5} />
              )}
            </button>
          </div>
        </div>

        {/* --- OVERLAY MOBILE MENU --- */}
        <div 
          className={`fixed inset-0 bg-[#073743] z-[205] transition-transform duration-500 ease-in-out lg:hidden flex flex-col justify-between pt-28 pb-12 px-6 sm:px-12 ${
            isOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Menu Items Group */}
          <div className="flex flex-col gap-6 justify-center flex-1">
            <p className="text-[#f7921e] text-[10px] font-black uppercase tracking-[0.5em] opacity-40">Navigation</p>
            
            {links.map((link, i) => (
              <a 
                key={link.name}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className={`text-4xl sm:text-5xl font-black text-white tracking-tighter hover:text-[#f7921e] transition-all ${
                  isOpen ? 'translate-x-0 opacity-100' : 'translate-x-10 opacity-0'
                }`}
                style={{ transitionDelay: isOpen ? `${i * 75}ms` : '0ms' }}
              >
                {link.name}
              </a>
            ))}
            
            {/* Client Portal in Mobile Menu (Visible uniquement sur mobile < sm) */}
            <button 
              onClick={() => { setIsOpen(false); setShowLogin(true); }}
              className="sm:hidden text-3xl font-black text-[#f7921e] flex items-center gap-3 transition-all text-left mt-4"
            >
              Client Portal <LogIn size={24} />
            </button>
          </div>

          {/* Footer Area of Mobile Menu */}
          <div className="space-y-4">
            <div className="h-px w-full bg-white/10"></div>
            <a 
              href="#contact" 
              onClick={() => setIsOpen(false)} 
              className="text-lg font-black text-[#f7921e] flex items-center gap-3 group pt-2"
            >
              Book Court Time <ArrowRight size={18} className="group-hover:translate-x-2 transition-transform" />
            </a>
          </div>
        </div>
      </nav>

      {/* --- SPACER HACK FOR FIXED NAV --- */}
      <div className={`${isScrolled ? 'h-16' : 'h-20 sm:h-24'} transition-all duration-500`}></div>

      {/* --- LOGIN MODAL --- */}
      {showLogin && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-[#073743]/90 backdrop-blur-sm transition-opacity"
            onClick={() => setShowLogin(false)}
          ></div>
          
          <div className="relative bg-white w-full max-w-sm sm:max-w-md rounded-[2rem] overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-300">
            <div className="p-6 sm:p-10">
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl sm:text-3xl font-black text-[#073743] tracking-tighter">
                  Client <span style={{ color: tennisOrange }}>Portal</span>
                </h2>
                <button onClick={() => setShowLogin(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>

              <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Email Address</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input type="email" className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-[#f7921e] outline-none text-sm transition-all" placeholder="player@tennis.com" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input type="password" className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-[#f7921e] outline-none text-sm transition-all" placeholder="••••••••" />
                  </div>
                </div>

                <button className="w-full py-4 bg-[#073743] text-white text-xs font-black uppercase tracking-[0.2em] rounded-xl hover:brightness-110 transition-all mt-4 active:scale-95 shadow-lg shadow-[#073743]/10">
                  Sign In
                </button>
              </form>
              <p className="text-center text-[9px] text-gray-400 mt-6 font-bold uppercase tracking-widest">Player & Schedule Management System</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Nav;