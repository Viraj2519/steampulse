import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { API_BASE } from '../utils/constants';
import styles from './ComparePage.module.css';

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

function gradeClass(g: string | null, mod: Record<string, string>) {
  if (!g) return mod.gradeNone;
  const l = g[0];
  if (l === 'A') return mod.gradeA;
  if (l === 'B') return mod.gradeB;
  if (l === 'C') return mod.gradeC;
  return mod.gradeF;
}

const SLOT_COLORS = ['var(--accent-blue)', 'var(--accent-green)', 'var(--accent-amber)'];

export default function ComparePage() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<LeaderboardEntry[]>([]);
  const [search, setSearch] = useState('');

  const { data: all, isLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ['leaderboard'],
    queryFn: async () => {
      const { data } = await axios.get(`${API_BASE}/api/publishers/leaderboard`);
      return data;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const filteredSuggestions = (all ?? []).filter(
    e =>
      !selected.some(s => s.id === e.id) &&
      (!search || e.name.toLowerCase().includes(search.toLowerCase())),
  );

  function addPublisher(entry: LeaderboardEntry) {
    if (selected.length >= 3 || selected.some(s => s.id === entry.id)) return;
    setSelected(prev => [...prev, entry]);
    setSearch('');
  }

  function removePublisher(id: number) {
    setSelected(prev => prev.filter(s => s.id !== id));
  }

  const metrics: { label: string; key: keyof LeaderboardEntry; format: (v: LeaderboardEntry) => string }[] = [
    { label: 'Health Grade', key: 'healthGrade', format: e => e.healthGrade ?? '—' },
    { label: 'RSI-14', key: 'latestRsi', format: e => e.latestRsi != null ? e.latestRsi.toFixed(1) : '—' },
    { label: 'Total Players', key: 'totalPlayers', format: e => e.totalPlayers.toLocaleString() },
    { label: 'Games Tracked', key: 'gameCount', format: e => String(e.gameCount) },
    { label: 'Exchange', key: 'ticker', format: e => e.ticker ?? (e.isPrivate ? 'Private' : '—') },
  ];

  const maxPlayers = Math.max(...selected.map(e => e.totalPlayers), 1);

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <button className={styles.back} onClick={() => navigate(-1)}>← Back</button>
        <div className={styles.headerLeft}>
          <span className={styles.title}>Publisher Comparison</span>
          <span className={styles.subtitle}>Select up to 3 publishers to compare side-by-side</span>
        </div>
        <button className={styles.lbBtn} onClick={() => navigate('/leaderboard')}>
          Leaderboard →
        </button>
      </div>

      {/* Publisher selector */}
      <div className={styles.selectorRow}>
        {selected.map((e, i) => (
          <div key={e.id} className={styles.selectedChip} style={{ borderColor: SLOT_COLORS[i] }}>
            <span className={styles.chipDot} style={{ background: SLOT_COLORS[i] }} />
            <span className={styles.chipName}>{e.name}</span>
            <button className={styles.chipRemove} onClick={() => removePublisher(e.id)}>×</button>
          </div>
        ))}
        {selected.length < 3 && (
          <div className={styles.addSlot}>
            <input
              className={styles.addInput}
              placeholder={`Add publisher ${selected.length + 1}...`}
              value={search}
              onChange={e => setSearch(e.target.value)}
              disabled={isLoading}
            />
            {search && filteredSuggestions.length > 0 && (
              <ul className={styles.suggestions}>
                {filteredSuggestions.slice(0, 8).map(e => (
                  <li key={e.id}>
                    <button className={styles.suggestion} onClick={() => addPublisher(e)}>
                      <span>{e.name}</span>
                      {e.ticker && <span className={styles.sugTicker}>{e.ticker}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {selected.length === 0 && (
        <p className={styles.hint}>Search for publishers above to start comparing.</p>
      )}

      {selected.length > 0 && (
        <>
          {/* Metric comparison table */}
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.metricCol}>Metric</th>
                  {selected.map((e, i) => (
                    <th key={e.id} className={styles.pubCol} style={{ color: SLOT_COLORS[i] }}>
                      {e.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {metrics.map(m => (
                  <tr key={m.label} className={styles.metricRow}>
                    <td className={styles.metricLabel}>{m.label}</td>
                    {selected.map((e, i) => (
                      <td key={e.id} className={styles.metricVal}>
                        {m.key === 'healthGrade' ? (
                          <span className={`${styles.grade} ${gradeClass(e.healthGrade, styles as unknown as Record<string, string>)}`}>
                            {m.format(e)}
                          </span>
                        ) : (
                          <span style={{ color: SLOT_COLORS[i] }}>{m.format(e)}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Player bar chart */}
          <div className={styles.chartSection}>
            <div className={styles.chartTitle}>Total Players (current)</div>
            <div className={styles.bars}>
              {selected.map((e, i) => (
                <div key={e.id} className={styles.barGroup}>
                  <div className={styles.barLabel}>{e.name}</div>
                  <div className={styles.barTrack}>
                    <div
                      className={styles.barFill}
                      style={{
                        width: `${(e.totalPlayers / maxPlayers) * 100}%`,
                        background: SLOT_COLORS[i],
                      }}
                    />
                  </div>
                  <div className={styles.barValue}>{e.totalPlayers.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div className={styles.linkRow}>
            {selected.map(e => (
              <button
                key={e.id}
                className={styles.pubLink}
                onClick={() => navigate(`/publisher/${encodeURIComponent(e.name)}`)}
              >
                View {e.name} →
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
