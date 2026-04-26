import { GameDetails } from '../../types/game';
import { StockData } from '../../types/stock';
import { AnalysisReport, HealthGrade, AnalyzePayload } from '../../types/analysis';
import { useAnalysis } from '../../hooks/useAnalysis';
import styles from './AnalysisCard.module.css';

interface Props {
  game: GameDetails;
  stockData?: StockData;
  newsSentimentAvg?: number | null;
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

export default function AnalysisCard({ game, stockData, newsSentimentAvg }: Props) {
  const { mutate, data, isPending, isError, error, reset, isSuccess } = useAnalysis();

  function friendlyError(e: Error | null): string {
    const msg = e?.message ?? '';
    // Surface the backend's message directly — it already has context
    if (msg && msg.length > 10) return msg;
    return 'Analysis failed. Check the backend terminal for details.';
  }

  function handleAnalyze() {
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
    };
    mutate(payload);
  }

  return (
    <section className={styles.panel} aria-label="Publisher health analysis">
      <div className={styles.header}>
        <h3 className={styles.title}>Publisher Health Analysis</h3>
        {!isPending && !isError && (
          <button
            className={styles.analyzeBtn}
            onClick={handleAnalyze}
          >
            {isSuccess ? 'Re-analyse' : 'Analyse'}
          </button>
        )}
      </div>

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
    </section>
  );
}
