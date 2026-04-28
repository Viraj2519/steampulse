import { EarningsData, EarningsVerdict } from '../../types/earnings';
import styles from './EarningsTimeline.module.css';

interface Props {
  data: EarningsData | undefined;
  isLoading: boolean;
  collapsed?: boolean;
  onToggle?: () => void;
}

function formatRevenue(val: number): string {
  if (val >= 1e9) return `$${(val / 1e9).toFixed(1)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(0)}M`;
  return `$${(val / 1e3).toFixed(0)}K`;
}

function formatEps(val: number): string {
  if (val < 0) return `-$${Math.abs(val).toFixed(2)}`;
  return `$${val.toFixed(2)}`;
}

function verdictClass(verdict: EarningsVerdict): string {
  if (verdict === 'beat') return styles.badgeBeat;
  if (verdict === 'miss') return styles.badgeMiss;
  if (verdict === 'in-line') return styles.badgeInLine;
  return styles.badgeNa;
}

function verdictLabel(verdict: EarningsVerdict): string {
  if (verdict === 'beat') return 'beat';
  if (verdict === 'miss') return 'miss';
  if (verdict === 'in-line') return 'in-line';
  return 'n/a';
}

export default function EarningsTimeline({ data, isLoading, collapsed, onToggle }: Props) {
  const available = data?.available === true ? data : null;
  const companyLabel = available?.companyName ?? '';

  return (
    <section className={styles.panel} aria-label="Earnings timeline">
      <button
        type="button"
        className={`${styles.panelHeader}${onToggle ? ` ${styles.panelHeaderClickable}` : ''}`}
        onClick={onToggle}
      >
        <span className={styles.panelTitle}>Earnings</span>
        {companyLabel && <span className={styles.companyTag}>{companyLabel}</span>}
        {available?.fromCache && <span className={styles.cacheTag}>cached</span>}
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
          {isLoading && (
            <div className={styles.skeletonGrid}>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={styles.skeleton} />
              ))}
            </div>
          )}

          {!isLoading && data && !data.available && (
            <div className={styles.unavailable}>
              <span className={styles.unavailableTitle}>Not available</span>
              <span className={styles.unavailableReason}>{data.reason}</span>
            </div>
          )}

          {!isLoading && available && (
            <div className={styles.grid}>
              {available.quarters.map(q => (
                <div key={q.endDate} className={styles.quarter}>
                  <span className={styles.quarterPeriod}>{q.period}</span>
                  <div className={styles.quarterTop}>
                    <span className={styles.eps}>{q.eps !== null ? formatEps(q.eps) : '—'}</span>
                    <span className={`${styles.badge} ${verdictClass(q.verdict)}`}>
                      {verdictLabel(q.verdict)}
                    </span>
                  </div>
                  {q.revenue !== null && (
                    <span className={styles.revenue}>{formatRevenue(q.revenue)} rev</span>
                  )}
                  {q.epsDelta !== null && (
                    <span
                      className={`${styles.delta} ${
                        q.epsDelta > 0 ? styles.deltaPos
                        : q.epsDelta < 0 ? styles.deltaNeg
                        : styles.deltaNeutral
                      }`}
                    >
                      {q.epsDelta > 0 ? '+' : ''}{q.epsDelta}% YoY
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
