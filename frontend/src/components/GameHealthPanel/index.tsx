import { GameDetails } from '../../types/game';
import { formatPlayerCount, formatPlayerDelta, formatDate } from '../../utils/formatters';
import styles from './GameHealthPanel.module.css';

interface Props {
  game: GameDetails;
}

export default function GameHealthPanel({ game }: Props) {
  const delta = game.playerCountDelta;
  const deltaClass =
    delta === null ? styles.deltaNeutral
    : delta > 0   ? styles.deltaPositive
    : delta < 0   ? styles.deltaNegative
    :               styles.deltaNeutral;

  return (
    <section className={styles.panel} aria-label="Game health">
      <div className={styles.header}>
        <div>
          <h2 className={styles.gameName}>{game.name}</h2>
          <p className={styles.developer}>{game.developer}</p>
        </div>
        <div className={styles.publisherStrip}>
          <span className={styles.publisherName}>{game.publisher}</span>
          {game.publisherInfo && !game.publisherInfo.isPrivate && game.publisherInfo.ticker && (
            <span className={styles.ticker}>{game.publisherInfo.ticker}</span>
          )}
          {game.publisherInfo?.isPrivate && (
            <span className={styles.privateTag}>Not publicly traded</span>
          )}
        </div>
      </div>

      <div className={styles.metrics}>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Review Score</span>
          <span className={styles.metricValue}>{game.reviewScore}%</span>
          <span className={styles.metricSub}>{game.reviewScoreDesc}</span>
        </div>

        <div className={styles.metric}>
          <span className={styles.metricLabel}>Total Reviews</span>
          <span className={styles.metricValue}>{game.reviewCount.toLocaleString()}</span>
        </div>

        <div className={styles.metric}>
          <span className={styles.metricLabel}>Current Players</span>
          <span className={styles.metricValue}>{formatPlayerCount(game.currentPlayers)}</span>
        </div>

        <div className={styles.metric}>
          <span className={styles.metricLabel}>30-Day Player Trend</span>
          <span className={`${styles.metricValue} ${deltaClass}`}>
            {delta === null ? 'Collecting data' : formatPlayerDelta(delta)}
          </span>
        </div>
      </div>

      <div className={styles.patches}>
        <h3 className={styles.patchesTitle}>Recent Updates</h3>
        {game.patches.length > 0 ? (
          <ul className={styles.patchList}>
            {game.patches.map(patch => (
              <li key={patch.id} className={styles.patchItem}>
                <a
                  className={styles.patchLink}
                  href={patch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {patch.title}
                </a>
                <span className={styles.patchDate}>{formatDate(patch.date)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.noPatches}>No recent updates found.</p>
        )}
      </div>
    </section>
  );
}
