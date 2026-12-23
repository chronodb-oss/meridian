import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Shell } from './components/Shell';
import { Compare } from './screens/Compare';
import { Edges } from './screens/Edges';
import { Overview } from './screens/Overview';
import { SearchScreen } from './screens/Search';

// The graph drawing library is larger than the rest of the UI, so it loads on first use.
const Graph = lazy(() => import('./screens/Graph'));

export function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Overview />} />
        <Route path="edges" element={<Edges />} />
        <Route path="search" element={<SearchScreen />} />
        <Route path="graph" element={<Graph />} />
        <Route path="compare" element={<Compare />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
