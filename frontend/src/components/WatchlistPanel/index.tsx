import { useNavigate } from 'react-router-dom';
import { WatchlistItem } from '../../hooks/useWatchlist';
import { useWatchlistSummaries } from '../../hooks/useWatchlistSummaries';
import styles from './WatchlistPanel.module.css';

interface Props {
  items: WatchlistItem[];
  onSelect: (appId: number, name: string) => void;
  onRemove: (appId: number) => void;
}

function gradeClass(g: string | null): string {
  if (!g) return styles.gradeNone;
  const l = g[0];
  if (l === 'A') return styles.gradeA;
  if (l === 'B') return styles.gradeB;
  if (l === 'C') return styles.gradeC;
  return styles.gradeF;
}

export default function WatchlistPanel({ items, onSelect, onRemove }: Props) {
  const navigate = useNavigate();
  const appIds = items.map(i => i.appId);
  const { data: summaries } = useWatchlistSummaries(appIds);

  if (items.length === 0) return null;

  function getSummary(appId: number) {
    return summaries?.find(s => s.appId === appId) ?? null;
  }

  return (
    <section className={styles.section}>
      <div className={styles.titleRow}>
        <h2 className={styles.title}>Your Watchlist</h2>
        <span className={styles.count}>{items.length} games</span>
      </div>
      <div className={styles.grid}>
        {items.map(item => {
          const summary = getSummary(item.appId);
          return (
            <div key={item.appId} className={styles.card}>
              <button
                className={styles.cardMain}
                onClick={() => onSelect(item.appId, item.name)}
              >
                {item.headerImage && (
                  <img className={styles.thumb} src={item.headerImage} alt="" loading="lazy" />
                )}
                <div className={styles.info}>
                  <span className={styles.name}>{item.name}</span>
                  <span className={styles.publisher}>{item.publisher}</span>
                </div>
                <div className={styles.metrics}>
                  {summary?.healthGrade ? (
                    <span className={`${styles.grade} ${gradeClass(summary.healthGrade)}`}>
                      {summary.healthGrade}
                    </span>
                  ) : (
                    <span className={styles.gradeNone}>—</span>
                  )}
                  {summary != null && (
                    <span className={styles.players}>
                      {summary.currentPlayers.toLocaleString()} playing
                    </span>
                  )}
                </div>
              </button>
              <div className={styles.actions}>
                <button
                  className={styles.pubBtn}
                  onClick={() => navigate(`/publisher/${encodeURIComponent(item.publisher)}`)}
                  aria-label={`View ${item.publisher} publisher page`}
                  title={`View ${item.publisher}`}
                >
                  ↗
                </button>
                <button
                  className={styles.removeBtn}
                  onClick={() => onRemove(item.appId)}
                  aria-label={`Remove ${item.name} from watchlist`}
                >
                  ×
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
