import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import UsernameSetupModal from '../auth/UsernameSetupModal.jsx';

export default function ProtectedRoute({ allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="shelfsync-backdrop flex min-h-screen items-center justify-center">
        <div className="glass-card rounded-2xl px-6 py-4 text-sm text-slate-700 dark:text-slate-300">
          Restoring ShelfSync session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user?.needsUsernameSetup) {
    return <UsernameSetupModal />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/pos" replace />;
  }

  return <Outlet />;
}
