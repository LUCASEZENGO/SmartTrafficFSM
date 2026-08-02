import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  TrafficCone,
  BarChart3,
  Settings as SettingsIcon,
  LogOut,
  User,
  Bell,
  Sun,
  Moon
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const SidebarLink = ({ to, icon: Icon, label, active }) => (
  <Link
    to={to}
    className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
      active
        ? 'bg-primary text-white shadow-lg shadow-primary/30'
        : 'text-text-muted hover:bg-primary/5 hover:text-primary'
    }`}
  >
    <Icon size={20} />
    <span className="font-medium">{label}</span>
  </Link>
);

const Layout = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const currentPath = location.pathname;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const displayName = user?.fullname || 'User';
  const displayRole = user?.role === 'admin' ? 'Administrator' : 'Operator';

  return (
    <div className="flex min-h-screen bg-background text-text">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border p-6 flex flex-col gap-8 glass">
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/40">
            <TrafficCone className="text-white" size={24} />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-none">SmartTraffic</h1>
            <p className="text-xs text-text-muted font-medium mt-1">FSM Controller</p>
          </div>
        </div>

        <nav className="flex flex-col gap-2 flex-1">
          <SidebarLink
            to="/dashboard"
            icon={LayoutDashboard}
            label="Dashboard"
            active={currentPath === '/dashboard'}
          />
          <SidebarLink
            to="/simulation"
            icon={TrafficCone}
            label="Simulation"
            active={currentPath === '/simulation'}
          />
          <SidebarLink
            to="/analytics"
            icon={BarChart3}
            label="Analytics"
            active={currentPath === '/analytics'}
          />
          {user?.role === 'admin' && (
            <SidebarLink
              to="/settings"
              icon={SettingsIcon}
              label="Settings"
              active={currentPath === '/settings'}
            />
          )}
        </nav>

        <div className="pt-6 border-t border-border">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-text-muted hover:bg-danger/10 hover:text-danger transition-all w-full"
          >
            <LogOut size={20} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar */}
        <header className="h-20 border-b border-border px-8 flex items-center justify-between glass">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-bold capitalize text-text">
              {currentPath.substring(1) || 'Overview'}
            </h2>
          </div>

          <div className="flex items-center gap-6">
            <button 
              onClick={toggleTheme}
              className="p-2 text-text-muted hover:text-primary transition-colors glass rounded-lg border border-border"
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>

            <button className="relative p-2 text-text-muted hover:text-primary transition-colors">
              <Bell size={20} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-danger rounded-full border-2 border-background"></span>
            </button>

            <div className="flex items-center gap-3 pl-6 border-l border-border">
              <div className="text-right">
                <p className="text-sm font-bold text-text">{displayName}</p>
                <p className="text-xs text-text-muted">{displayRole}</p>
              </div>
              <div className="w-10 h-10 bg-surface border border-border rounded-full flex items-center justify-center hover:border-primary/50 transition-colors cursor-pointer">
                <User size={20} className="text-text-muted" />
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
