import { ReactNode, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Search, GitCompare, BarChart3, Settings, FileText, Code2, ArrowLeft, LucideIcon } from 'lucide-react';
import FilterRibbon from './FilterRibbon';
import SharedUseBanner from './SharedUseBanner';
import ThemeToggle from './ThemeToggle';
import { useScrollMemory } from '../utils/pageMemory';
import logoImage from '../assets/images/qoblogo.png';

export interface NavItem {
  path: string;
  icon: LucideIcon;
  label: string;
}

interface LayoutProps {
  children: ReactNode;
  // For applications that show these pages inside their own frame.
  extraNavItems?: NavItem[];
  sidebarFooter?: ReactNode;
  banner?: ReactNode;
  onFilterChange?: (filters: {
    project?: string;
    provider?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  }) => void;
}

const navItems: NavItem[] = [
  { path: '/', icon: Home, label: 'Home' },
  { path: '/search', icon: Search, label: 'Search Runs' },
  { path: '/compare', icon: GitCompare, label: 'Compare' },
  { path: '/analytics', icon: BarChart3, label: 'Run Analytics' },
  { path: '/algorithms', icon: Code2, label: 'Algorithm Analytics' },
  { path: '/reports', icon: FileText, label: 'Reports' },
];
const settingsItem: NavItem = { path: '/settings', icon: Settings, label: 'Settings' };

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.path}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors ${
        active ? 'bg-primary/10 text-primary' : 'text-dark-text-muted hover:bg-dark-raised hover:text-dark-text'
      }`}
    >
      <Icon size={17} />
      {item.label}
    </Link>
  );
}

export default function Layout({ children, onFilterChange, extraNavItems = [], sidebarFooter, banner = <SharedUseBanner /> }: LayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  useScrollMemory();

  // No filters on run details, compare, and search pages
  const isRunDetails = location.pathname.startsWith('/runs/');
  const isFilteredRuns = location.pathname === '/runs-filtered';
  const isCompare = location.pathname === '/compare';
  const isSearch = location.pathname === '/search';
  const isAnalytics = location.pathname === '/analytics';
  const isAlgorithms = location.pathname === '/algorithms';
  const isReports = location.pathname === '/reports';
  const isSettings = location.pathname === '/settings';
  const isExtraPage = extraNavItems.some((item) => item.path === location.pathname);
  const isGetStarted = location.pathname === '/get-started';
  const filtersDisabled = isGetStarted || isRunDetails || isCompare || isSearch || isReports || isSettings;

  const items = [...navItems, ...extraNavItems];
  const current = [...items, settingsItem].find((item) => item.path === location.pathname);

  // The page a run was opened from, for the Back link
  const [cameFrom, setCameFrom] = useState(() => (window.history.state?.idx > 0 ? '' : 'Home')); // unknown after a reload
  const pageName = isFilteredRuns ? 'Runs' : isGetStarted ? 'Get started' : current?.label;
  useEffect(() => {
    if (pageName) setCameFrom(pageName);
  }, [pageName]);
  const goBack = () => {
    // idx is the router's position in this tab's history; a run opened from a link or bookmark has nothing before it
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/');
  };

  return (
    <div className="min-h-screen bg-dark-bg print:min-h-0 print:bg-white">
      {/* Sidebar */}
      <aside className="theme-dark text-dark-text print:hidden fixed left-0 top-0 h-screen w-60 bg-dark-surface border-r border-dark-border flex flex-col">
        <Link to="/" className="flex items-center gap-2.5 h-14 px-4 border-b border-dark-border">
          <span className="h-8 w-10 overflow-hidden flex items-center justify-center flex-shrink-0">
            <img src={logoImage} alt="" className="max-w-none w-[5.5rem]" />
          </span>
          <span>
            <span className="block font-semibold text-heading leading-tight">QObserva</span>
            <span className="block text-[11px] text-dark-text-muted leading-tight">Quantum Observability</span>
          </span>
        </Link>

        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-0.5">
          {items.map((item) => <NavLink key={item.path} item={item} active={item === current} />)}
        </nav>
        <div className="px-3 py-3 border-t border-dark-border">
          <NavLink item={settingsItem} active={settingsItem === current} />
        </div>
        {sidebarFooter}
      </aside>

      {/* Main content */}
      <div className="ml-60 print:ml-0">
        <header className="print:hidden sticky top-0 z-20 h-14 px-6 flex items-center justify-between bg-dark-bg/85 backdrop-blur border-b border-dark-border">
          <div className="flex items-center gap-2 text-sm">
            {isRunDetails ? (
              <>
                <button type="button" onClick={goBack} className="btn-secondary !py-1.5 inline-flex items-center gap-1.5">
                  <ArrowLeft size={15} /> {cameFrom ? `Back to ${cameFrom}` : 'Back'}
                </button>
                <span className="font-medium text-heading ml-2">Run Details</span>
              </>
            ) : <span className="font-medium text-heading">{pageName}</span>}
          </div>
          <ThemeToggle />
        </header>
        <div className="print:hidden">{banner}</div>
        {!isExtraPage && <FilterRibbon
          onFilterChange={onFilterChange}
          disabled={filtersDisabled}
          visible={
            isAnalytics
              ? { project: true, provider: false, status: false, time: true, algorithm: false }
              : isAlgorithms
              ? { project: true, provider: true, status: true, time: true, algorithm: false }
              : undefined
          }
          showExport={!(isReports || isSettings || isAnalytics || isAlgorithms)}
        />}
        <main className="px-6 py-5 max-w-[1600px] mx-auto print:p-0">{children}</main>
      </div>
    </div>
  );
}
