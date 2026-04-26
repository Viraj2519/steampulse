import styles from './StockChart.module.css';

export default function StockUnavailable() {
  return (
    <section className={styles.panel} aria-label="Stock data unavailable">
      <div className={styles.unavailable}>
        <p className={styles.unavailableTitle}>Not publicly traded</p>
        <p>Stock data is not available for this publisher.</p>
      </div>
    </section>
  );
}
