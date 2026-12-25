import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { CartProvider } from './context/CartContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import WhatsAppFloating from './components/WhatsAppFloating';
import { FiArrowLeft } from 'react-icons/fi';
import Home from './pages/Home';
import Portfolio from './pages/Portfolio';
import Services from './pages/Services';
import Cart from './pages/Cart';
import Booking from './pages/Booking';
import StudioAssistant from './components/StudioAssistant';

// The admin area is a separate download, so visitors don't load it.
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const PortfolioManager = lazy(() => import('./pages/admin/PortfolioManager'));
const ServiceManager = lazy(() => import('./pages/admin/ServiceManager'));
const BookingManager = lazy(() => import('./pages/admin/BookingManager'));
const AccountSettings = lazy(() => import('./pages/admin/AccountSettings'));

// Protected Route wrapper
const ProtectedRoute = ({ children }) => {
  const { isAdmin } = useAuth();
  return isAdmin ? children : <Navigate to="/admin/login" replace />;
};

const PublicLayout = ({ children }) => {
  const { isAdmin } = useAuth();
  return (
    <>
      <Navbar />
      <main>{children}</main>
      <Footer />
      {!isAdmin && <WhatsAppFloating />}
      {isAdmin && (
        <Link 
          to="/admin/dashboard" 
          className="btn btn-primary animate-fade-in" 
          style={{ position: 'fixed', bottom: '24px', left: '24px', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.5)', padding: '10px 16px', borderRadius: '50px', fontSize: '0.9rem' }}
        >
          <FiArrowLeft /> Back to Admin
        </Link>
      )}
    </>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Suspense fallback={<div className="spinner" />}>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<PublicLayout><Home /></PublicLayout>} />
              <Route path="/portfolio" element={<PublicLayout><Portfolio /></PublicLayout>} />
              <Route path="/services" element={<PublicLayout><Services /></PublicLayout>} />
              <Route path="/cart" element={<PublicLayout><Cart /></PublicLayout>} />
              <Route path="/booking" element={<PublicLayout><Booking /></PublicLayout>} />

              {/* Admin routes */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>}>
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<></>} />
                <Route path="portfolio" element={<PortfolioManager />} />
                <Route path="services" element={<ServiceManager />} />
                <Route path="bookings" element={<BookingManager />} />
                <Route path="settings" element={<AccountSettings />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <StudioAssistant />

          <ToastContainer
            position="top-right"
            autoClose={3000}
            hideProgressBar={false}
            theme="dark"
            toastStyle={{ background: 'var(--charcoal-3)', border: '1px solid rgba(201,168,76,0.2)', color: 'var(--cream)' }}
          />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
