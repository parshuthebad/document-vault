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
    `shrink-0 whitespace-nowrap px-3 py-2 rounded-md text-sm font-medium transition ${
      isActive
        ? 'bg-brand-600 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen w-full flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="w-full px-4 sm:px-6 lg:px-8 flex items-center justify-between h-14">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="font-semibold text-brand-700 text-lg tracking-tight flex items-center gap-1.5">
              <span className="text-xl">🔐</span>
              Document Vault
            </NavLink>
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
        <nav aria-label="Main navigation" className="flex border-t border-slate-100 px-2 sm:px-4 gap-1 overflow-x-auto py-1.5">
          <NavLink to="/" end className={linkClass}><span aria-hidden="true">🏠 </span>Overview</NavLink>
          <NavLink to="/documents" className={linkClass}><span aria-hidden="true">📁 </span>My documents</NavLink>
          <NavLink to="/shared" className={linkClass}><span aria-hidden="true">🤝 </span>Shared</NavLink>
          <NavLink to="/favorites" className={linkClass}><span aria-hidden="true">⭐ </span>Favorites</NavLink>
          <NavLink to="/tags" className={linkClass}><span aria-hidden="true">🏷️ </span>Tags</NavLink>
          <NavLink to="/activity" className={linkClass}><span aria-hidden="true">🕒 </span>Activity</NavLink>
          <NavLink to="/trash" className={linkClass}><span aria-hidden="true">🗑️ </span>Trash</NavLink>
          <NavLink to="/profile" className={linkClass}><span aria-hidden="true">👤 </span>Profile</NavLink>
        </nav>
      </header>
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-400">
        Shared Document Vault · Private storage with per-file permissions
      </footer>
    </div>
  );
}
