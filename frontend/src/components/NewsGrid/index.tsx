import type { NewsHeadline } from '../../types/sentiment';
import styles from './NewsGrid.module.css';

interface Props {
  headlines: NewsHeadline[] | undefined;
  isLoading: boolean;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function NewsGrid({ headlines, isLoading }: Props) {
  if (isLoading) {
    return (
      <div className={styles.grid}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={styles.skeleton} />
        ))}
      </div>
    );
  }

  if (!headlines?.length) {
    return <p className={styles.empty}>No articles found. Check back soon.</p>;
  }

  return (
    <div className={styles.grid}>
      {headlines.map((h, i) => (
        <a
          key={i}
          href={h.url}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.card}
        >
          <div className={styles.cardTop}>
            <span className={styles.source}>{h.source}</span>
            <span className={`${styles.badge} ${styles[`badge${capitalize(h.sentiment)}`]}`}>
              {h.sentiment}
            </span>
          </div>
          <p className={styles.headline}>{h.title}</p>
          <span className={styles.date}>{formatDate(h.publishedAt)}</span>
        </a>
      ))}
    </div>
  );
}
