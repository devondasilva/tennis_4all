import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { SlidersHorizontal } from 'lucide-react';
import { useFetch } from '../lib/store';
import type { Level, Program } from '../lib/api';
import ProgramCard from '../components/ProgramCard';
import { PageHeader, Spinner } from '../components/ui';

const filters: { id: 'all' | Level; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'BEGINNER', label: 'Beginner' },
  { id: 'INTERMEDIATE', label: 'Intermediate' },
  { id: 'ADVANCED', label: 'Advanced' },
];

export default function Programs() {
  const { data, loading } = useFetch<Program[]>('/programs');
  const [f, setF] = useState<'all' | Level>('all');
  const list = data?.filter((p) => f === 'all' || p.level === 'ALL' || p.level === f) ?? [];

  return (
    <>
      <PageHeader eyebrow="Choose Your Pathway" title="On-Court" accent="Programs.">
        From your very first rally to tournament prep — every program is coached by certified pros and bookable online.
      </PageHeader>
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center gap-2 mb-8 flex-wrap">
          <SlidersHorizontal size={16} className="text-navy/40 mr-1" />
          {filters.map((x) => (
            <button key={x.id} onClick={() => setF(x.id)} className={`label !tracking-widest px-4 py-2.5 rounded-full border transition-all ${f === x.id ? 'bg-navy text-white border-navy' : 'border-gray-200 hover:border-navy'}`}>
              {x.label}
            </button>
          ))}
        </div>
        {loading ? <div className="flex justify-center py-20"><Spinner /></div> : (
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
            <AnimatePresence mode="popLayout">{list.map((p) => <ProgramCard key={p.id} p={p} />)}</AnimatePresence>
          </div>
        )}
      </div>
    </>
  );
}
