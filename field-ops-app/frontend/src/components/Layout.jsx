import { Outlet, NavLink, useNavigate } from 'react-router-dom';

const nav = [
  { to: '/',          label: 'Dashboard',   icon: '▦' },
  { to: '/documents', label: 'Documents',   icon: '📄' },
  { to: '/reports',   label: 'Daily Reports',icon: '📋' },
  { to: '/timecards', label: 'Time Cards',  icon: '⏱' },
  { to: '/safety',    label: 'Safety',      icon: '⛑' },
  { to: '/resources', label: 'Resources',   icon: '📦' },
];

export default function Layout() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-56 bg-gray-900 flex flex-col">
        <div className="px-4 py-5 border-b border-gray-700">
          <p className="text-white font-bold text-lg leading-tight">Field Ops</p>
          <p className="text-gray-400 text-xs mt-0.5">{user.name}</p>
          <span className="inline-block mt-1 text-xs bg-blue-600 text-white px-2 py-0.5 rounded capitalize">
            {user.role?.replace('_', ' ')}
          </span>
        </div>
        <nav className="flex-1 px-2 py-4 space-y-0.5">
          {nav.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`
              }
            >
              <span className="w-5 text-center">{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-gray-700">
          <button
            onClick={logout}
            className="w-full text-left text-gray-400 hover:text-white text-sm px-3 py-2 rounded-md hover:bg-gray-700 transition-colors"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
