import { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { StockData, RangeKey } from '../../types/stock';
import { filterByRange, rsiLabel, rsiClass, formatVolume, deltaClass } from '../../utils/chartHelpers';
import styles from './StockChart.module.css';

interface Props {
  data: StockData;
  collapsed?: boolean;
  onToggle?: () => void;
}

const RANGES: RangeKey[] = ['30D', '90D', '1Y'];

export default function StockChart({ data, collapsed, onToggle }: Props) {
  const [range, setRange] = useState<RangeKey>('30D');

  const chartData = filterByRange(data.prices, range).map(p => ({
    date: p.date.slice(5),
    close: p.close,
  }));

  const rsi = data.rsi14;
  const rsiTag = rsi !== null ? rsiLabel(rsi) : null;
  const rsiColorClass = rsi !== null ? styles[rsiClass(rsi)] : '';

  const d7Class = styles[deltaClass(data.delta7d)];
  const d30Class = styles[deltaClass(data.delta30d)];
  const priceClass = styles[deltaClass(data.change)];

  return (
    <section className={styles.panel} aria-label={`Stock chart for ${data.ticker}`}>
      {/* div header (not button) because it contains nested range buttons */}
      <div
        className={`${styles.panelHeader}${onToggle ? ` ${styles.panelHeaderClickable}` : ''}`}
        onClick={onToggle}
      >
        <span className={styles.ticker}>{data.ticker}</span>
        {data.fromCache && <span className={styles.cacheTag}>cached</span>}
        <span className={styles.spacer} />
        <div
          className={styles.rangeGroup}
          role="group"
          aria-label="Chart range"
          onClick={e => e.stopPropagation()}
        >
          {RANGES.map(r => (
            <button
              key={r}
              className={`${styles.rangeBtn} ${range === r ? styles.rangeBtnActive : ''}`}
              onClick={() => setRange(r)}
              aria-pressed={range === r}
            >
              {r}
            </button>
          ))}
        </div>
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
          <div className={styles.chartWrap}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickLine={false}
                  axisLine={false}
                  width={52}
                  tickFormatter={v => `$${v.toFixed(0)}`}
                />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 11 }}
                  labelStyle={{ color: 'var(--text-secondary)' }}
                  formatter={(value) => value != null ? [`$${Number(value).toFixed(2)}`, 'Close'] : ['—', 'Close']}
                />
                <Line
                  type="monotone"
                  dataKey="close"
                  stroke="var(--accent-blue)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className={styles.metrics}>
            <div className={styles.metric}>
              <span className={styles.metricLabel}>Price</span>
              <span className={`${styles.metricValue} ${priceClass}`}>
                ${data.price.toFixed(2)}
              </span>
              <span className={`${styles.metricSub} ${priceClass}`}>
                {data.change >= 0 ? '+' : ''}{data.change.toFixed(2)} ({data.changePercent >= 0 ? '+' : ''}{data.changePercent.toFixed(2)}%)
              </span>
            </div>

            <div className={styles.metric}>
              <span className={styles.metricLabel}>7D Delta</span>
              <span className={`${styles.metricValue} ${d7Class}`}>
                {data.delta7d !== null ? `${data.delta7d >= 0 ? '+' : ''}${data.delta7d}%` : '—'}
              </span>
            </div>

            <div className={styles.metric}>
              <span className={styles.metricLabel}>30D Delta</span>
              <span className={`${styles.metricValue} ${d30Class}`}>
                {data.delta30d !== null ? `${data.delta30d >= 0 ? '+' : ''}${data.delta30d}%` : '—'}
              </span>
            </div>

            <div className={styles.metric}>
              <span className={styles.metricLabel}>Volume</span>
              <span className={styles.metricValue}>{formatVolume(data.volume)}</span>
            </div>

            {rsi !== null && (
              <div className={styles.metric}>
                <span className={styles.metricLabel}>RSI-14</span>
                <span className={`${styles.metricValue} ${rsiColorClass}`}>{rsi.toFixed(1)}</span>
                <span className={`${styles.metricSub} ${rsiColorClass}`}>{rsiTag}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
