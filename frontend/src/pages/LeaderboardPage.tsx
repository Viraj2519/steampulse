import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { API_BASE } from '../utils/constants';
import styles from './LeaderboardPage.module.css';

interface LeaderboardEntry {
  id: number;
  name: string;
  ticker: string | null;
  isPrivate: boolean;
  healthGrade: string | null;
  latestRsi: number | null;
  totalPlayers: number;
  gameCount: number;
}

type SortKey = 'name' | 'healthGrade' | 'latestRsi' | 'totalPlayers' | 'gameCount';

function gradeOrder(g: string | null): number {
  const map: Record<string, number> = { 'A+': 7, A: 6, 'A-': 5, 'B+': 4, B: 3, 'B-': 2, 'C+': 1, C: 0, 'C-': -1, D: -2, F: -3 };
  return g ? (map[g] ?? -4) : -5;
}

function gradeClass(g: string | null): string {
  if (!g) return styles.gradeNone;
  const letter = g[0];
  if (letter === 'A') return styles.gradeA;
  if (letter === 'B') return styles.gradeB;
  if (letter === 'C') return styles.gradeC;
  return styles.gradeF;
}

export default function LeaderboardPage() {
  const navigate = useNavigate();
  const [sortKey, setSortKey] = useState<SortKey>('totalPlayers');
  const [sortDesc, setSortDesc] = useState(true);
  const [filter, setFilter] = useState('');

  const seedMutation = useMutation({
    mutationFn: () => axios.post(`${API_BASE}/api/publishers/seed`),
  });

  const { data, isLoading, isError } = useQuery<LeaderboardEntry[]>({
    queryKey: ['leaderboard'],
    queryFn: async () => {
      const { data } = await axios.get(`${API_BASE}/api/publishers/leaderboard`);
      return data;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDesc(d => !d);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  }

  const sorted = [...(data ?? [])]
    .filter(e => !filter || e.name.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => {
      let diff = 0;
      if (sortKey === 'name') diff = a.name.localeCompare(b.name);
      else if (sortKey === 'healthGrade') diff = gradeOrder(a.healthGrade) - gradeOrder(b.healthGrade);
      else if (sortKey === 'latestRsi') diff = (a.latestRsi ?? -1) - (b.latestRsi ?? -1);
      else if (sortKey === 'totalPlayers') diff = a.totalPlayers - b.totalPlayers;
      else if (sortKey === 'gameCount') diff = a.gameCount - b.gameCount;
      return sortDesc ? -diff : diff;
    });

  function arrow(key: SortKey) {
    if (sortKey !== key) return <span className={styles.sortArrowInactive}>↕</span>;
    return <span className={styles.sortArrow}>{sortDesc ? '↓' : '↑'}</span>;
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <button className={styles.back} onClick={() => navigate(-1)}>← Back</button>
        <div className={styles.headerLeft}>
          <span className={styles.title}>Publisher Leaderboard</span>
          <span className={styles.subtitle}>All tracked publishers ranked by activity</span>
        </div>
        <button
          className={styles.seedBtn}
          onClick={() => seedMutation.mutate()}
          disabled={seedMutation.isPending || seedMutation.isSuccess}
          title="Use AI to discover and sync all games for every publisher"
        >
          {seedMutation.isPending
            ? 'Syncing…'
            : seedMutation.isSuccess
            ? 'Sync Started ✓'
            : 'Sync All Games'}
        </button>
        <button className={styles.compareBtn} onClick={() => navigate('/compare')}>
          Compare →
        </button>
      </div>

      <div className={styles.filterRow}>
        <input
          className={styles.filterInput}
          placeholder="Filter publishers..."
          value={filter}
          onChange={e => setFilter(e.target.value)}
        />
        <span className={styles.count}>{sorted.length} publishers</span>
      </div>

      {isLoading && (
        <div className={styles.skeletonList}>
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className={styles.skeletonRow} />)}
        </div>
      )}

      {seedMutation.isSuccess && (
        <p className={styles.seedNotice}>
          AI sync running in background — leaderboard will update over the next few minutes. Refresh the page to see new data.
        </p>
      )}
      {seedMutation.isError && (
        <p className={styles.error}>Failed to start sync. Check that the backend is running.</p>
      )}

      {isError && <p className={styles.error}>Failed to load leaderboard.</p>}

      {!isLoading && !isError && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.th}>#</th>
                <th className={`${styles.th} ${styles.sortable}`} onClick={() => handleSort('name')}>
                  Publisher {arrow('name')}
                </th>
                <th className={styles.th}>Ticker</th>
                <th className={`${styles.th} ${styles.sortable}`} onClick={() => handleSort('healthGrade')}>
                  Health {arrow('healthGrade')}
                </th>
                <th className={`${styles.th} ${styles.sortable}`} onClick={() => handleSort('latestRsi')}>
                  RSI-14 {arrow('latestRsi')}
                </th>
                <th className={`${styles.th} ${styles.sortable}`} onClick={() => handleSort('totalPlayers')}>
                  Players {arrow('totalPlayers')}
                </th>
                <th className={`${styles.th} ${styles.sortable}`} onClick={() => handleSort('gameCount')}>
                  Games {arrow('gameCount')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((entry, i) => (
                <tr
                  key={entry.id}
                  className={styles.row}
                  onClick={() => navigate(`/publisher/${encodeURIComponent(entry.name)}`)}
                >
                  <td className={`${styles.td} ${styles.rank}`}>{i + 1}</td>
                  <td className={`${styles.td} ${styles.nameCell}`}>
                    <span className={styles.pubName}>{entry.name}</span>
                  </td>
                  <td className={styles.td}>
                    {entry.ticker ? (
                      <span className={styles.ticker}>{entry.ticker}</span>
                    ) : (
                      <span className={styles.private}>Private</span>
                    )}
                  </td>
                  <td className={styles.td}>
                    {entry.healthGrade ? (
                      <span className={`${styles.grade} ${gradeClass(entry.healthGrade)}`}>
                        {entry.healthGrade}
                      </span>
                    ) : (
                      <span className={styles.gradeNone}>—</span>
                    )}
                  </td>
                  <td className={styles.td}>
                    {entry.latestRsi != null ? (
                      <span className={
                        entry.latestRsi < 30 ? styles.rsiOversold
                          : entry.latestRsi > 70 ? styles.rsiOverbought
                          : styles.rsiNeutral
                      }>
                        {entry.latestRsi.toFixed(1)}
                      </span>
                    ) : <span className={styles.muted}>—</span>}
                  </td>
                  <td className={styles.td}>
                    {entry.totalPlayers > 0
                      ? <span className={styles.players}>{entry.totalPlayers.toLocaleString()}</span>
                      : <span className={styles.muted}>—</span>}
                  </td>
                  <td className={styles.td}>
                    {entry.gameCount > 0
                      ? <span className={styles.muted}>{entry.gameCount}</span>
                      : <span className={styles.muted}>—</span>}
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.empty}>
                    {filter ? 'No publishers match your filter.' : 'No publisher data yet — search for some games first.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
