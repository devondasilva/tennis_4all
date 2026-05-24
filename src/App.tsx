import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Nav from './components/Nav';
import Footer from './components/Footer';
import Programs from './pages/Programs';
import About from './pages/About';
import Contact from './pages/Contact';

import Home from './pages/Home';
// import Dashboard from './pages/Dashboard';

const App: React.FC = () => {
  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAF5] text-[#073743] font-sans selection:bg-[#f7921e] selection:text-white">
      {/* Ta barre de navigation reste visible sur toutes les pages */}
      <Nav />

      {/* Le moteur de rendu des pages */}
      <main className="flex-grow">
        <Routes>
          {/* Page d'accueil (ta One-Page avec toutes les sections de tennis) */}
          <Route path="/" element={<Home />} />
          <Route path="/programs" element={<Programs />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          
          {/* Route pour ton Espace Client / Dashboard */}
          <Route path="/dashboard" element={<DashboardSimulation />} />
        </Routes>
      </main>

      {/* Ton footer épuré */}
      <Footer />
    </div>
  );
};

// --- SIMULATIONS TEMPORAIRES (À remplacer par tes vrais composants) ---


const DashboardSimulation = () => (
  <div className="pt-24 px-6 max-w-7xl mx-auto">
    <h1 className="text-4xl font-black text-[#f7921e]">Player Dashboard</h1>
    <p className="text-gray-600 mt-2">Welcome to your private session, schedules, and packages tracking.</p>
  </div>
);

export default App;