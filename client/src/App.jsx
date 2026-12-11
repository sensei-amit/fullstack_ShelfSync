import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider, useTheme } from './context/ThemeContext.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import AppShell from './components/layout/AppShell.jsx';

import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import PosPage from './pages/PosPage.jsx';
import InventoryPage from './pages/InventoryPage.jsx';
import ExcelPipelinePage from './pages/ExcelPipelinePage.jsx';
import AnalyticsDashboardPage from './pages/AnalyticsDashboardPage.jsx';
import SalesHistoryPage from './pages/SalesHistoryPage.jsx';
import SuppliersPage from './pages/SuppliersPage.jsx';
import StaffPage from './pages/StaffPage.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function DefaultRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'OWNER' ? '/dashboard' : '/pos'} replace />;
}

function ThemedToaster() {
  const { isDark } = useTheme();
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        style: isDark
          ? {
              background: '#0F172A',
              color: '#F8FAFC',
              border: '1px solid #334155',
              fontSize: '13px',
            }
          : {
              background: '#FFFFFF',
              color: '#0F172A',
              border: '1px solid #CBD5E1',
              fontSize: '13px',
            },
      }}
    />
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/" element={<DefaultRedirect />} />

              <Route element={<ProtectedRoute allowedRoles={['OWNER', 'CASHIER']} />}>
                <Route element={<AppShell />}>
                  <Route path="/pos" element={<PosPage />} />
                  <Route path="/inventory" element={<InventoryPage />} />
                  <Route path="/sales" element={<SalesHistoryPage />} />

                  <Route element={<ProtectedRoute allowedRoles={['OWNER']} />}>
                    <Route path="/dashboard" element={<AnalyticsDashboardPage />} />
                    <Route path="/excel-pipeline" element={<ExcelPipelinePage />} />
                    <Route path="/suppliers" element={<SuppliersPage />} />
                    <Route path="/staff" element={<StaffPage />} />
                  </Route>
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>

          <ThemedToaster />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
