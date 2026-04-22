import { Outlet, NavLink, useNavigate } from 'react-router-dom';

const nav = [
  { to: '/',          label: 'Home',      icon: '▦' },
  { to: '/documents', label: 'Docs',      icon: '📄' },
  { to: '/reports',   label: 'Reports',   icon: '📋' },
  { to: '/timecards', label: 'Time',      icon: '⏱' },
  { to: '/safety',    label: 'Safety',    icon: '⛑' },
  { to: '/resources', label: 'Resources', icon: '📦' },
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
      {/* ── Desktop sidebar ── */}
      <aside className="hidden md:flex w-56 bg-gray-900 flex-col flex-shrink-0">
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
                  isActive ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700 hover:text-white'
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

      {/* ── Main area ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile top header */}
        <header className="md:hidden flex items-center justify-between bg-gray-900 px-4 py-3 flex-shrink-0">
          <span className="text-white font-bold text-lg">Field Ops</span>
          <div className="flex items-center gap-3">
            <span className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded capitalize">
              {user.role?.replace('_', ' ')}
            </span>
            <button onClick={logout} className="text-gray-400 text-xs hover:text-white">
              Sign out
            </button>
          </div>
        </header>

        {/* Page content — scrollable, padded above bottom nav on mobile */}
        <main className="flex-1 overflow-auto pb-20 md:pb-0">
          <Outlet />
        </main>

        {/* ── Mobile bottom tab bar ── */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 safe-area-pb z-40">
          <div className="flex">
            {nav.map(({ to, label, icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex-1 flex flex-col items-center justify-center py-2 text-xs font-medium transition-colors min-h-[56px] ${
                    isActive ? 'text-blue-600' : 'text-gray-500'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={`text-xl mb-0.5 ${isActive ? 'opacity-100' : 'opacity-60'}`}>{icon}</span>
                    <span>{label}</span>
                    {isActive && <span className="absolute bottom-0 w-8 h-0.5 bg-blue-600 rounded-t" />}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
