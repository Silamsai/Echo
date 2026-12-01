import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useEffect, lazy, Suspense, type ReactNode } from 'react';
import useAuthStore from './store/authStore';

import Login from './pages/Login';
import Register from './pages/Register';
import VerifyOTP from './pages/VerifyOTP';
import ForgotPassword from './pages/ForgotPassword';
import TermsConditions from './pages/TermsConditions';
import PrivacyPolicy from './pages/EchoPrivacy';
import GoogleSuccess from './pages/GoogleSuccess';
import Home from './pages/Home';
import Search from './pages/Search';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Admin from './pages/Admin';
import Settings from './pages/Settings';
import Meet from './pages/Meet';
import { setPostLoginRedirect, peekPostLoginRedirect } from './utils/postLoginRedirect';

// Video meeting room pulls in LiveKit's UI — load it only when needed
const MeetRoom = lazy(() => import('./pages/MeetRoom'));

import LeftNavbar from './components/LeftNavbar';
import useConfigStore from './store/configStore';
import useChatStore from './store/chatStore';
import { EchoMark } from './components/Logo';

/* Full-screen pages that still require sign-in (e.g. a shared meeting link) */
const RequireAuth = ({ children }: { children: ReactNode }) => {
  const { user } = useAuthStore();
  const location = useLocation();
  if (!user) {
    setPostLoginRedirect(location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }
  return (
    <Suspense fallback={<div className="h-[100dvh] flex items-center justify-center bg-app"><span className="spinner text-mute" /></div>}>
      {children}
    </Suspense>
  );
};

const ProtectedLayout = ({ children }: { children: ReactNode }) => {
  const { user } = useAuthStore();
  const { activeConversation } = useChatStore();
  const location = useLocation();
  const isChatOpenOnMobile = location.pathname === '/' && activeConversation;

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-app text-pri">
      <LeftNavbar />

      {/* Page content; leaves room for the mobile tab bar */}
      <div className={`flex-1 min-w-0 overflow-hidden flex flex-col relative md:pb-0 ${isChatOpenOnMobile ? 'pb-0' : 'pb-[60px]'}`}>
        {children}
      </div>
    </div>
  );
};

const App = () => {
  const { initialize, isInitialized, user } = useAuthStore();
  const { fetchConfig } = useConfigStore();

  useEffect(() => {
    initialize();
    fetchConfig(); // Load branding & features config

    // Initialize theme — apply light/dark class correctly
    const theme = localStorage.getItem('theme') || 'dark';
    const chatTheme = localStorage.getItem('chatTheme') || 'midnight';
    if (theme === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
    }
    document.documentElement.dataset.chatTheme = chatTheme;
  }, [initialize, fetchConfig]);

  if (!isInitialized) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-5 bg-app">
        <EchoMark size={44} />
        <span className="spinner text-mute" aria-label="Loading" />
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-primary)',
            borderRadius: '10px',
            boxShadow: 'var(--shadow-md)',
            fontSize: '13.5px',
            padding: '10px 14px',
          },
          success: { iconTheme: { primary: '#22c55e', secondary: '#fff' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
        }}
      />
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={user ? <Navigate to={peekPostLoginRedirect()} replace /> : <Login />} />
        <Route path="/register" element={user ? <Navigate to={peekPostLoginRedirect()} replace /> : <Register />} />
        <Route path="/verify-otp" element={user ? <Navigate to={peekPostLoginRedirect()} replace /> : <VerifyOTP />} />
        <Route path="/forgot-password" element={user ? <Navigate to="/" replace /> : <ForgotPassword />} />
        <Route path="/terms" element={<TermsConditions />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/google-success" element={<GoogleSuccess />} />

        {/* Protected routes wrapped in ProtectedLayout */}
        <Route path="/" element={<ProtectedLayout><Home /></ProtectedLayout>} />
        <Route path="/search" element={<ProtectedLayout><Search /></ProtectedLayout>} />
        <Route path="/notifications" element={<ProtectedLayout><Notifications /></ProtectedLayout>} />
        <Route path="/profile" element={<ProtectedLayout><Profile /></ProtectedLayout>} />
        <Route path="/settings" element={<ProtectedLayout><Settings /></ProtectedLayout>} />
        <Route path="/meet" element={<ProtectedLayout><Meet /></ProtectedLayout>} />
        <Route path="/meet/:code" element={<RequireAuth><MeetRoom /></RequireAuth>} />
        {/* Admin panel has its own full-screen layout with its own sidebar */}
        <Route path="/admin/:section?" element={
          !user ? <Navigate to="/login" replace /> :
            !user?.isAdmin ? <Navigate to="/" replace /> :
              <Admin />
        } />

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
