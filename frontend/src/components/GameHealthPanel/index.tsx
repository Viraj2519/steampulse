import { useNavigate } from 'react-router-dom';
import { GameDetails } from '../../types/game';
import { formatPlayerCount, formatPlayerDelta, formatDate } from '../../utils/formatters';
import styles from './GameHealthPanel.module.css';

interface Props {
  game: GameDetails;
  collapsed?: boolean;
  onToggle?: () => void;
}

export default function GameHealthPanel({ game, collapsed, onToggle }: Props) {
  const navigate = useNavigate();
  const delta = game.playerCountDelta;
  const deltaClass =
    delta === null ? styles.deltaNeutral
    : delta > 0   ? styles.deltaPositive
    : delta < 0   ? styles.deltaNegative
    :               styles.deltaNeutral;

  return (
    <section className={styles.panel} aria-label="Game health">
      <button
        type="button"
        className={`${styles.panelHeader}${onToggle ? ` ${styles.panelHeaderClickable}` : ''}`}
        onClick={onToggle}
      >
        <span className={styles.panelTitle}>{game.name}</span>
        {game.publisherInfo && !game.publisherInfo.isPrivate && game.publisherInfo.ticker && (
          <span className={styles.ticker}>{game.publisherInfo.ticker}</span>
        )}
        {game.publisherInfo?.isPrivate && (
          <span className={styles.privateTag}>Private</span>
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
      </button>

      {!collapsed && (
        <div className={styles.panelBody}>
          <div className={styles.infoStrip}>
            <span className={styles.developer}>{game.developer}</span>
            <div className={styles.publisherStrip}>
              <span className={styles.publisherName}>{game.publisher}</span>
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
              <span className={styles.metricLabel}>30-Day Trend</span>
              <span className={`${styles.metricValue} ${deltaClass}`}>
                {delta === null ? 'Collecting' : formatPlayerDelta(delta)}
              </span>
            </div>
          </div>

          {game.shortDesc && (
            <p className={styles.shortDesc}>{game.shortDesc}</p>
          )}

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

          {/* Parent game banner — shown when this app is a DLC */}
          {game.type === 'dlc' && game.parentGame && (
            <div className={styles.parentBanner}>
              <span className={styles.parentLabel}>DLC for</span>
              <button
                type="button"
                className={styles.parentLink}
                onClick={() => navigate(`/game/${game.parentGame!.appId}`)}
              >
                {game.parentGame.name}
              </button>
            </div>
          )}

          {/* DLC list */}
          {game.dlc.length > 0 && (
            <div className={styles.dlcSection}>
              <h3 className={styles.patchesTitle}>
                DLC &amp; Expansions
                <span className={styles.dlcCount}>{game.dlc.length}</span>
              </h3>
              <ul className={styles.dlcList}>
                {game.dlc.map(d => (
                  <li key={d.appId} className={styles.dlcItem}>
                    <button
                      type="button"
                      className={styles.dlcLink}
                      onClick={() => navigate(`/game/${d.appId}`)}
                    >
                      {d.name}
                    </button>
                    {d.publisherInfo?.ticker && (
                      <span className={styles.dlcTicker}>{d.publisherInfo.ticker}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Collection bundles */}
          {game.bundles.length > 0 && (
            <div className={styles.bundleSection}>
              <h3 className={styles.patchesTitle}>In Collections</h3>
              <div className={styles.bundleList}>
                {game.bundles.map(bundle => (
                  <div key={bundle.packageId} className={styles.bundleItem}>
                    <span className={styles.bundleName}>{bundle.name}</span>
                    <span className={styles.bundleApps}>{bundle.apps.length} apps</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}
    </section>
  );
}
