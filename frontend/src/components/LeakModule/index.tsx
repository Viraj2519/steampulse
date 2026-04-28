import { LeakRecord, ClaimType, SourceTier } from '../../types/leak';
import { useLeaks, useScrapeLeaks, useUpdateLeakStatus } from '../../hooks/useLeaks';
import styles from './LeakModule.module.css';

interface Props {
  publisher: string;
  collapsed?: boolean;
  onToggle?: () => void;
}

const CLAIM_CLASS: Record<ClaimType, string> = {
  sequel:       styles.claimSequel,
  dlc:          styles.claimDlc,
  port:         styles.claimPort,
  acquisition:  styles.claimAcquisition,
  cancellation: styles.claimCancellation,
  other:        styles.claimOther,
};

const TIER_CLASS: Record<SourceTier, string> = {
  esrb:       styles.tierEsrb,
  uspto:      styles.tierUspto,
  court:      styles.tierCourt,
  dev:        styles.tierDev,
  journalist: styles.tierJournalist,
  forum:      styles.tierForum,
  chan:        styles.tierChan,
};

const TIER_LABEL: Record<SourceTier, string> = {
  esrb:       'ESRB',
  uspto:      'USPTO',
  court:      'Court',
  dev:        'Dev',
  journalist: 'Press',
  forum:      'Forum',
  chan:        '4Chan',
};

function barClass(confidence: number): string {
  if (confidence >= 0.7) return styles.barHigh;
  if (confidence >= 0.4) return styles.barMid;
  return styles.barLow;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function LeakCard({ leak, publisher }: { leak: LeakRecord; publisher: string }) {
  const { mutate: updateStatus } = useUpdateLeakStatus();

  return (
    <div className={styles.leak}>
      <div className={styles.leakTop}>
        <span className={`${styles.claimBadge} ${CLAIM_CLASS[leak.claimType]}`}>{leak.claimType}</span>
        <span className={`${styles.tierBadge} ${TIER_CLASS[leak.sourceTier]}`}>{TIER_LABEL[leak.sourceTier]}</span>
        <div className={styles.confidenceBar}>
          <span className={styles.confidenceLabel}>{Math.round(leak.confidence * 100)}%</span>
          <div className={styles.barTrack}>
            <div
              className={`${styles.barFill} ${barClass(leak.confidence)}`}
              style={{ width: `${Math.round(leak.confidence * 100)}%` }}
            />
          </div>
        </div>
      </div>

      <p className={styles.leakSummary}>{leak.summary}</p>

      <div className={styles.leakMeta}>
        <span className={styles.metaDate}>{formatDate(leak.publishedAt)}</span>
        {leak.corrobCount > 1 && (
          <span className={styles.corrobBadge}>{leak.corrobCount}× corroborated</span>
        )}
        <div className={styles.statusActions}>
          <button
            className={`${styles.actionBtn} ${styles.actionBtnConfirm}`}
            onClick={() => updateStatus({ id: leak.id, status: 'confirmed', publisher })}
            title="Mark confirmed"
          >
            ✓
          </button>
          <button
            className={`${styles.actionBtn} ${styles.actionBtnDeny}`}
            onClick={() => updateStatus({ id: leak.id, status: 'denied', publisher })}
            title="Mark denied"
          >
            ✗
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LeakModule({ publisher, collapsed, onToggle }: Props) {
  const { data, isLoading } = useLeaks(publisher);
  const { mutate: scrape, isPending: isScraping } = useScrapeLeaks(publisher);

  const leaks = data?.leaks ?? [];
  const scanning = data?.scanning ?? false;
  const isActive = scanning || isScraping || isLoading;

  return (
    <section className={styles.panel} aria-label="Leak intelligence">
      <div
        className={`${styles.panelHeader}${onToggle ? ` ${styles.panelHeaderClickable}` : ''}`}
        onClick={onToggle}
      >
        <span className={styles.panelTitle}>Leak Intelligence</span>

        {isActive ? (
          <span className={styles.scanningPill}>
            <span className={styles.scanningDot} />
            Scanning…
          </span>
        ) : (
          <button
            className={styles.scrapeBtn}
            onClick={e => { e.stopPropagation(); scrape(); }}
            disabled={isScraping}
          >
            Re-scan
          </button>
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
      </div>

      {!collapsed && (
        <div className={styles.panelBody}>
          {/* Loading DB query */}
          {isLoading && (
            <div className={styles.skeletonWrap}>
              <div className={styles.skeleton} />
              <div className={styles.skeleton} />
            </div>
          )}

          {/* LLM scan in progress */}
          {!isLoading && scanning && (
            <div className={styles.scanningState}>
              <div className={styles.scanRing} />
              <div className={styles.scanText}>
                <span className={styles.scanHeading}>Scanning gaming press…</span>
                <span className={styles.scanSub}>
                  AI is reading 7 outlets for leaks about {publisher}
                </span>
              </div>
            </div>
          )}

          {/* No leaks, not scanning */}
          {!isLoading && !scanning && leaks.length === 0 && (
            <div className={styles.empty}>
              <span>No active leaks in recent coverage</span>
              <span className={styles.emptyHint}>
                Hit Re-scan to search again — results refresh every 30 min automatically
              </span>
            </div>
          )}

          {/* Leak cards */}
          {!isLoading && leaks.map(leak => (
            <LeakCard key={leak.id} leak={leak} publisher={publisher} />
          ))}
        </div>
      )}
    </section>
  );
}
