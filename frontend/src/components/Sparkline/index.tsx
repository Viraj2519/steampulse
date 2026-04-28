import styles from './Sparkline.module.css';

interface Props {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
}

export default function Sparkline({ data, width = 80, height = 28, color = 'var(--accent-blue)' }: Props) {
  if (data.length < 2) return <span className={styles.empty}>—</span>;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - 2 - ((v - min) / range) * (height - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const last = data[data.length - 1];
  const first = data[0];
  const trending = last >= first;

  return (
    <svg
      width={width}
      height={height}
      className={styles.svg}
      aria-hidden="true"
      style={{ '--spark-color': trending ? 'var(--accent-green)' : 'var(--accent-red)' } as React.CSSProperties}
    >
      <polyline
        points={pts}
        fill="none"
        stroke={color === 'auto' ? 'var(--spark-color)' : color}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
