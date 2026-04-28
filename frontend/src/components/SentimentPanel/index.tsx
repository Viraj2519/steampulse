import { NewsSentimentData } from '../../types/sentiment';
import styles from './SentimentPanel.module.css';

interface Props {
  publisher: string;
  gameName: string | null;
  news: NewsSentimentData | undefined;
  newsLoading: boolean;
  newsError: boolean;
  collapsed?: boolean;
  onToggle?: () => void;
}

function sentimentBadgeClass(s: 'positive' | 'neutral' | 'negative'): string {
  if (s === 'positive') return styles.badgePositive;
  if (s === 'negative') return styles.badgeNegative;
  return styles.badgeNeutral;
}

function avgLabel(avg: number): string {
  if (avg > 0.1) return 'Positive';
  if (avg < -0.1) return 'Negative';
  return 'Neutral';
}

function avgClass(avg: number): string {
  if (avg > 0.1) return styles.avgPositive;
  if (avg < -0.1) return styles.avgNegative;
  return styles.avgNeutral;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function SkeletonRows() {
  return (
    <div className={styles.skeletonWrap}>
      <div className={styles.skeleton} />
      <div className={`${styles.skeleton} ${styles.skeletonShort}`} />
      <div className={styles.skeleton} />
    </div>
  );
}

export default function SentimentPanel({
  publisher,
  gameName,
  news,
  newsLoading,
  newsError,
  collapsed,
  onToggle,
}: Props) {
  return (
    <section className={styles.panel} aria-label="News sentiment">
      <button
        type="button"
        className={`${styles.panelHeader}${onToggle ? ` ${styles.panelHeaderClickable}` : ''}`}
        onClick={onToggle}
      >
        <span className={styles.panelTitle}>Gaming News</span>
        {news && (
          <span className={`${styles.avgPill} ${avgClass(news.sentimentAvg)}`}>
            {avgLabel(news.sentimentAvg)} · {news.headlines.length}
          </span>
        )}
        {onToggle && (
          <svg
            className={`${styles.chevron} ${!collapsed ? styles.chevronUp : ''}`}
            width="14" height="14" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2.5"
            strokeLinecap="round" strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        )}
      </button>

      {!collapsed && (
        <div className={styles.panelBody}>
          {newsLoading && <SkeletonRows />}
          {newsError && <p className={styles.unavailable}>News data unavailable</p>}
          {news && !newsLoading && (
            news.headlines.length === 0 ? (
              <p className={styles.empty}>
                No recent news found for {gameName} or {publisher}.
              </p>
            ) : (
              <ul className={styles.newsList}>
                {news.headlines.map((h, i) => (
                  <li key={i} className={styles.newsItem}>
                    <span className={`${styles.badge} ${sentimentBadgeClass(h.sentiment)}`}>
                      {h.sentiment}
                    </span>
                    <div className={styles.newsContent}>
                      <a
                        className={styles.newsTitle}
                        href={h.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {h.title}
                      </a>
                      <span className={styles.newsMeta}>
                        {h.source} · {formatDate(h.publishedAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )
          )}
        </div>
      )}
    </section>
  );
}
