import styles from './SignalHeatmap.module.css';

export interface SignalCell {
  label: string;
  value: string;
  signal: 'positive' | 'neutral' | 'negative' | 'na';
}

interface Props {
  cells: SignalCell[];
  collapsed?: boolean;
  onToggle?: () => void;
}

const SIGNAL_CLASS: Record<SignalCell['signal'], string> = {
  positive: 'cellPositive',
  neutral:  'cellNeutral',
  negative: 'cellNegative',
  na:       'cellNa',
};

export default function SignalHeatmap({ cells, collapsed, onToggle }: Props) {
  return (
    <section className={styles.panel} aria-label="Signal heatmap">
      <button
        type="button"
        className={`${styles.panelHeader}${onToggle ? ` ${styles.panelHeaderClickable}` : ''}`}
        onClick={onToggle}
      >
        <span className={styles.panelTitle}>Signal Heatmap</span>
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
          <div className={styles.grid}>
            {cells.map((cell) => (
              <div
                key={cell.label}
                className={`${styles.cell} ${styles[SIGNAL_CLASS[cell.signal]]}`}
              >
                <span className={styles.cellLabel}>{cell.label}</span>
                <span className={styles.cellValue}>{cell.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
