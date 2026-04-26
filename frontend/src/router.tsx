import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import SearchPage from './pages/SearchPage';
import PublisherPage from './pages/PublisherPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <SearchPage /> },
      { path: 'publisher/:name', element: <PublisherPage /> },
    ],
  },
]);
