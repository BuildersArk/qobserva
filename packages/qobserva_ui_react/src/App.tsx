import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Navigate, Routes, Route, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';

// Each page's code loads when it is first opened.
const RunDetails = lazy(() => import('./pages/RunDetails'));
const Compare = lazy(() => import('./pages/Compare'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Algorithms = lazy(() => import('./pages/Algorithms'));
const Settings = lazy(() => import('./pages/Settings'));
const FilteredRuns = lazy(() => import('./pages/FilteredRuns'));
const SearchRuns = lazy(() => import('./pages/SearchRuns'));
const Reports = lazy(() => import('./pages/Reports'));
const GetStarted = lazy(() => import('./pages/GetStarted'));

/** Links to reports made before 0.2.0 */
function OldReportLink() {
  return <Navigate to={`/reports${useLocation().search}`} replace />;
}

function App() {
  const [filters, setFilters] = useState<{
    project?: string;
    provider?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    algorithm?: string;
  }>({});

  const handleFilterChange = (newFilters: {
    project?: string;
    provider?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    algorithm?: string;
  }) => {
    setFilters(newFilters);
  };

  return (
    <BrowserRouter>
      <Layout onFilterChange={handleFilterChange}>
        <Suspense fallback={<div className="text-center py-12 text-dark-text-muted">Loading...</div>}>
            <Routes>
              <Route path="/" element={<Home filters={filters} />} />
              <Route path="/search" element={<SearchRuns />} />
              <Route path="/runs/:runId" element={<RunDetails />} />
              <Route path="/runs-filtered" element={<FilteredRuns />} />
              <Route path="/compare" element={<Compare />} />
              <Route path="/analytics" element={<Analytics filters={filters} />} />
              <Route path="/algorithms" element={<Algorithms filters={filters} />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/report" element={<OldReportLink />} />
              <Route path="/get-started" element={<GetStarted />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
