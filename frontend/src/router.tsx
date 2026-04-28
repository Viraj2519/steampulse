import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import SearchPage from './pages/SearchPage';
import GamePage from './pages/GamePage';
import PublisherPage from './pages/PublisherPage';
import LeaderboardPage from './pages/LeaderboardPage';
import ComparePage from './pages/ComparePage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <SearchPage /> },
      { path: 'game/:appId', element: <GamePage /> },
      { path: 'publisher/:name', element: <PublisherPage /> },
      { path: 'leaderboard', element: <LeaderboardPage /> },
      { path: 'compare', element: <ComparePage /> },
    ],
  },
]);
