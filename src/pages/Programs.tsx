import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, 
  CircleDot, 
  Zap, 
  Flame, 
  CheckCircle2, 
  ArrowRight, 
  SlidersHorizontal,
  Award,
  Clock,
  Gauge
} from 'lucide-react';

interface Program {
  id: string;
  title: string;
  tagline: string;
  desc: string;
  duration: string;
  intensity: string;
  price: string;
  badge: string;
  features: string[];
  level: 'all' | 'beginner' | 'advanced';
  icon: React.ReactNode;
  color: string;
}

const Programs: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'beginner' | 'advanced'>('all');

  const allPrograms: Program[] = [
    {
      id: 'private',
      title: "Private Coaching",
      tagline: "One-on-One Custom Mastery",
      desc: "Accelerate your technique, positioning, and tactical awareness with drills engineered specifically for your game profile.",
      duration: "60 / 90 Mins",
      intensity: "Custom",
      price: "$90",
      badge: "Most Popular",
      features: ["Biomechanical video reviews", "Custom tactical blueprint", "Match-play simulations"],
      level: "all",
      icon: <Users size={24} />,
      color: "#073743"
    },
    {
      id: 'clinics',
      title: "Group Clinics",
      tagline: "High-Energy Tactical Squads",
      desc: "Drill with players of your exact skill level. Master patterns of play, doubles communication, and competitive live-ball scenarios.",
      duration: "2 Hours",
      intensity: "High",
      price: "$35",
      badge: "Max 4 per court",
      features: ["Live-ball situational drills", "Point-play analysis", "Dynamic footwork blocks"],
      level: "beginner",
      icon: <CircleDot size={24} />,
      color: "#f7921e"
    },
    {
      id: 'cardio',
      title: "Cardio Tennis",
      tagline: "Heart-Pumping Court Fitness",
      desc: "The ultimate high-energy workout merging non-stop tennis drills with high-intensity cardiovascular music and training.",
      duration: "60 Mins",
      intensity: "Extreme",
      price: "$25",
      badge: "Fitness Focus",
      features: ["Heart-rate tracking dynamic", "Calorie-burning structures", "All skill levels welcome"],
      level: "all",
      icon: <Flame size={24} />,
      color: "#e11d48"
    },
    {
      id: 'pro-camp',
      title: "Elite Dynamic Camp",
      tagline: "Weekend Tournament Prep",
      desc: "Designed exclusively for competitive and tournament players looking to refine structural strategy and mental grit under pressure.",
      duration: "Full Weekend",
      intensity: "Pro-Level",
      price: "$299",
      badge: "Advanced Only",
      features: ["Match play video tracking", "Mental toughness seminars", "Serve & Return optimization"],
      level: "advanced",
      icon: <Zap size={24} />,
      color: "#10b981"
    }
  ];

  const filteredPrograms = allPrograms.filter(p => filter === 'all' || p.level === filter || p.level === 'all');

  return (
    <div className="min-h-screen bg-[#F8FAF5] text-[#073743] font-sans selection:bg-[#f7921e] selection:text-white overflow-x-hidden pt-32 pb-24">
      
      {/* Background Blobs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[20%] left-[-10%] w-[50%] h-[50%] bg-[#073743]/5 blur-[130px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-5%] w-[40%] h-[40%] bg-[#f7921e]/5 blur-[120px] rounded-full"></div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6">
        
        {/* --- HEADER --- */}
        <div className="max-w-3xl mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#073743]/5 border border-[#073743]/10 mb-6 text-[#073743]">
            <SlidersHorizontal size={12} />
            <span className="text-[10px] font-black uppercase tracking-[0.2em]">Our Methodology</span>
          </div>
          <h1 className="text-5xl md:text-7xl font-black tracking-tighter leading-none mb-6">
            CHOOSE YOUR <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#f7921e] to-[#073743]">PATHWAY.</span>
          </h1>
          <p className="text-gray-500 text-lg leading-relaxed">
            From precision technical micro-adjustments in private lessons to high-octane competitive group structures, select the program built for your evolution.
          </p>
        </div>

        {/* --- FILTER CONTROLS --- */}
        <div className="flex flex-wrap gap-3 mb-16 border-b border-gray-200/60 pb-8">
          {(['all', 'beginner', 'advanced'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`px-6 py-3 rounded-xl font-black uppercase tracking-widest text-xs transition-all ${
                filter === type 
                  ? 'bg-[#073743] text-white shadow-lg' 
                  : 'bg-white border border-gray-100 text-[#073743] hover:border-gray-300'
              }`}
            >
              {type === 'all' && 'All Systems'}
              {type === 'beginner' && 'Club & Intermediate'}
              {type === 'advanced' && 'Tournament & Elite'}
            </button>
          ))}
        </div>

        {/* --- PROGRAMS GRID --- */}
        <motion.div layout className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-24">
          <AnimatePresence mode="popLayout">
            {filteredPrograms.map((prog) => (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.3 }}
                key={prog.id}
                className="bg-white border border-gray-100 rounded-[3rem] p-8 md:p-12 shadow-xl shadow-gray-200/30 flex flex-col justify-between relative overflow-hidden group hover:shadow-2xl hover:shadow-[#f7921e]/5 transition-all"
              >
                <div>
                  {/* Top line card */}
                  <div className="flex justify-between items-start mb-8">
                    <div 
                      className="w-14 h-14 rounded-2xl flex items-center justify-center transition-colors"
                      style={{ backgroundColor: `${prog.color}10`, color: prog.color }}
                    >
                      {prog.icon}
                    </div>
                    <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full bg-gray-50 border border-gray-100 text-gray-400">
                      {prog.badge}
                    </span>
                  </div>

                  {/* Title block */}
                  <h2 className="text-3xl font-black tracking-tight mb-2">{prog.title}</h2>
                  <p className="text-xs font-black uppercase tracking-wider mb-6 italic" style={{ color: prog.color }}>
                    {prog.tagline}
                  </p>
                  <p className="text-gray-500 text-sm leading-relaxed mb-8">
                    {prog.desc}
                  </p>

                  {/* Micro Specs */}
                  <div className="grid grid-cols-2 gap-4 p-4 bg-[#F8FAF5] rounded-2xl mb-8">
                    <div className="flex items-center gap-2.5">
                      <Clock size={14} className="text-gray-400" />
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400">Duration</p>
                        <p className="text-xs font-black">{prog.duration}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Gauge size={14} className="text-gray-400" />
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400">Intensity</p>
                        <p className="text-xs font-black">{prog.intensity}</p>
                      </div>
                    </div>
                  </div>

                  {/* Features checklist */}
                  <div className="space-y-3.5 mb-8">
                    {prog.features.map((feat, index) => (
                      <div key={index} className="flex items-center gap-3 text-xs font-bold text-gray-600">
                        <CheckCircle2 size={16} className="text-[#f7921e] flex-shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pricing & CTA Line */}
                <div className="pt-6 border-t border-gray-50 flex justify-between items-center mt-auto">
                  <div>
                    <span className="text-2xl font-black tracking-tight">{prog.price}</span>
                    <span className="text-gray-400 text-[10px] font-bold uppercase tracking-wider"> / session</span>
                  </div>
                  <a 
                    href="#contact" 
                    className="px-6 py-3.5 bg-[#073743] text-white font-black uppercase tracking-widest text-[10px] rounded-xl flex items-center gap-2 hover:bg-[#f7921e] transition-colors"
                  >
                    Request Court <ArrowRight size={12} />
                  </a>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        {/* --- BOTTOM ADAPTIVE FOOTNOTE --- */}
        <div className="bg-[#05161a] border border-[#f7921e]/30 rounded-[3rem] p-8 md:p-12 text-white relative overflow-hidden flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="absolute top-0 right-0 w-80 h-80 bg-[#f7921e]/10 blur-[100px] pointer-events-none rounded-full"></div>
          
          <div className="flex gap-4 items-start relative z-10">
            <div className="w-12 h-12 bg-[#f7921e]/10 rounded-xl flex items-center justify-center text-[#f7921e] border border-[#f7921e]/20 flex-shrink-0">
              <Award size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black uppercase tracking-tight mb-1">Need a custom training matrix?</h3>
              <p className="text-gray-400 text-xs max-w-xl">
                We coordinate specialized structural training profiles for corporate teams, visiting family academies, or specific high-performance long-term goals.
              </p>
            </div>
          </div>

          <a href="#contact" className="w-full md:w-auto px-8 py-4 bg-[#f7921e] text-[#073743] text-xs font-black uppercase tracking-widest rounded-xl text-center hover:brightness-110 active:scale-98 transition-all relative z-10">
            Consult With Coach
          </a>
        </div>

      </div>
    </div>
  );
};

export default Programs;