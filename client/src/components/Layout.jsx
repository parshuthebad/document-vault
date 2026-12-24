import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const linkClass = ({ isActive }) =>
    `px-3 py-2 rounded-md text-sm font-medium transition ${
      isActive
        ? 'bg-brand-600 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="font-semibold text-brand-700 text-lg tracking-tight flex items-center gap-1.5">
              <span className="text-xl">🔐</span>
              Document Vault
            </NavLink>
            <nav className="hidden sm:flex gap-1">
              <NavLink to="/" end className={linkClass}>My Documents</NavLink>
              <NavLink to="/shared" className={linkClass}>Shared with Me</NavLink>
              <NavLink to="/trash" className={linkClass}>Trash</NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-500 hidden sm:inline truncate max-w-[180px]">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="text-sm text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition"
            >
              Log out
            </button>
          </div>
        </div>
        <nav className="sm:hidden flex border-t border-slate-100 px-2 gap-1 overflow-x-auto py-1">
          <NavLink to="/" end className={linkClass}>My Docs</NavLink>
          <NavLink to="/shared" className={linkClass}>Shared</NavLink>
          <NavLink to="/trash" className={linkClass}>Trash</NavLink>
        </nav>
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-400">
        Shared Document Vault · Private storage with per-file permissions
      </footer>
    </div>
  );
}
