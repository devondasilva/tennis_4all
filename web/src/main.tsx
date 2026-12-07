import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import './index.css';
import { AppProvider } from './lib/store';
import Nav from './components/Nav';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import Home from './pages/Home';
import Programs from './pages/Programs';
import Book from './pages/Book';
import Packages from './pages/Packages';
import Account from './pages/Account';
import { About, Contact, NotFound } from './pages/Info';
import { CheckoutCancel, CheckoutDemo, CheckoutPaypal, CheckoutSuccess } from './pages/Checkout';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <ScrollTop />
        <div className="flex flex-col min-h-screen overflow-x-clip bg-court text-navy font-sans selection:bg-orange selection:text-white">
          <Nav />
          <main className="flex-grow">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/programs" element={<Programs />} />
              <Route path="/book" element={<Book />} />
              <Route path="/packages" element={<Packages />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/account" element={<Account />} />
              <Route path="/checkout/success" element={<CheckoutSuccess />} />
              <Route path="/checkout/paypal" element={<CheckoutPaypal />} />
              <Route path="/checkout/cancel" element={<CheckoutCancel />} />
              <Route path="/checkout/demo" element={<CheckoutDemo />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <Footer />
          <AuthModal />
        </div>
      </AppProvider>
    </BrowserRouter>
  </StrictMode>,
);
