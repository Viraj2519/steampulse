import { GameDetails } from '../../types/game';
import { StockData } from '../../types/stock';
import { AnalysisReport, HealthGrade, AnalyzePayload } from '../../types/analysis';
import { EarningsData } from '../../types/earnings';
import { ActiveLeakSummary } from '../../types/leak';
import { useAnalysis } from '../../hooks/useAnalysis';
import styles from './AnalysisCard.module.css';

interface Props {
  game: GameDetails;
  stockData?: StockData;
  newsSentimentAvg?: number | null;
  earningsData?: EarningsData;
  activeLeaks?: ActiveLeakSummary[];
  collapsed?: boolean;
  onToggle?: () => void;
}

const GRADE_CLASS: Record<HealthGrade, string> = {
  Strong:     'gradeStrong',
  Stable:     'gradeStable',
  Weakening:  'gradeWeakening',
  Distressed: 'gradeDistressed',
};

function ReportView({ report }: { report: AnalysisReport }) {
  const gradeClass = styles[GRADE_CLASS[report.health_grade]];

  return (
    <div className={styles.report}>
      <div className={styles.gradeRow}>
        <span className={`${styles.gradeBadge} ${gradeClass}`}>{report.health_grade}</span>
        <p className={styles.gradeReasoning}>{report.health_reasoning}</p>
      </div>

      <div className={styles.sections}>
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Game Portfolio</h4>
          <p className={styles.sectionBody}>{report.game_portfolio_summary}</p>
        </div>

        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Community Sentiment</h4>
          <p className={styles.sectionBody}>{report.sentiment_narrative}</p>
        </div>

        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Earnings Context</h4>
          <p className={styles.sectionBody}>{report.earnings_context}</p>
        </div>

        {report.active_leaks_summary && (
          <div className={styles.section}>
            <h4 className={styles.sectionTitle}>Active Leaks</h4>
            <p className={styles.sectionBody}>{report.active_leaks_summary}</p>
          </div>
        )}

        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Risk Factors</h4>
          <ul className={styles.list}>
            {report.risk_factors.map((r, i) => (
              <li key={i} className={styles.listItem}>{r}</li>
            ))}
          </ul>
        </div>

        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Watch Points</h4>
          <ul className={styles.list}>
            {report.watch_points.map((w, i) => (
              <li key={i} className={styles.listItem}>{w}</li>
            ))}
          </ul>
        </div>
      </div>

      <p className={styles.disclaimer}>Research tool — not financial advice</p>
    </div>
  );
}

export default function AnalysisCard({ game, stockData, newsSentimentAvg, earningsData, activeLeaks, collapsed, onToggle }: Props) {
  const { mutate, data, isPending, isError, error, reset, isSuccess } = useAnalysis();

  function friendlyError(e: Error | null): string {
    const msg = e?.message ?? '';
    if (msg && msg.length > 10) return msg;
    return 'Analysis failed. Check the backend terminal for details.';
  }

  function handleAnalyze() {
    const latestVerdict = earningsData?.available ? earningsData.quarters[0]?.verdict : undefined;
    const payload: AnalyzePayload = {
      appId: game.appId,
      gameName: game.name,
      publisher: game.publisher,
      ticker: game.publisherInfo?.ticker ?? null,
      reviewScore: game.reviewScore,
      reviewCount: game.reviewCount,
      patchCount30d: game.patches.length,
      playerDelta30d: game.playerCountDelta,
      stockDelta30d: stockData?.delta30d ?? null,
      rsi: stockData?.rsi14 ?? null,
      newsSentimentAvg: newsSentimentAvg ?? null,
      earningsBeatMiss: latestVerdict && latestVerdict !== 'na' ? latestVerdict : null,
      guidanceSentiment: earningsData?.available ? earningsData.guidanceSentiment : null,
      activeLeaks: activeLeaks ?? [],
    };
    mutate(payload);
  }

  return (
    <section className={styles.panel} aria-label="Publisher health analysis">
      {/* div header (not button) because it contains a nested analyzeBtn */}
      <div
        className={`${styles.panelHeader}${onToggle ? ` ${styles.panelHeaderClickable}` : ''}`}
        onClick={onToggle}
      >
        <span className={styles.panelTitle}>Publisher Health Analysis</span>
        <button
          className={styles.analyzeBtn}
          onClick={e => { e.stopPropagation(); handleAnalyze(); }}
          disabled={isPending}
        >
          {isSuccess ? 'Re-analyse' : 'Analyse'}
        </button>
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
          {isPending && (
            <div className={styles.loadingWrap} aria-label="Analysing...">
              <div className={styles.skeleton} />
              <div className={`${styles.skeleton} ${styles.skeletonShort}`} />
              <div className={styles.skeleton} />
            </div>
          )}

          {isError && !isPending && (
            <div className={styles.errorWrap}>
              <p className={styles.errorMsg}>{friendlyError(error)}</p>
              <button className={styles.retryBtn} onClick={reset}>
                Try again
              </button>
            </div>
          )}

          {data && !isPending && !isError && <ReportView report={data} />}

          {!data && !isPending && !isError && (
            <p className={styles.prompt}>
              Click <strong>Analyse</strong> to generate an AI health report for{' '}
              <strong>{game.publisher}</strong>.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
