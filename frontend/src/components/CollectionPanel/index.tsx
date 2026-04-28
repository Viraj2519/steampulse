import { useNavigate } from 'react-router-dom';
import { GameDetails } from '../../types/game';
import styles from './CollectionPanel.module.css';

interface Props {
  game: GameDetails;
  collapsed?: boolean;
  onToggle?: () => void;
}

export default function CollectionPanel({ game, collapsed, onToggle }: Props) {
  const navigate = useNavigate();

  const isDlc = game.type === 'dlc' || game.type === 'episode' || game.type === 'series';
  const hasDlc = game.dlc.length > 0;
  const hasBundles = game.bundles.length > 0;
  const dlcWithAltPublisher = game.dlc.filter(d => d.publisherInfo);

  // Nothing to show → render nothing
  if (!isDlc && !hasDlc && !hasBundles) return null;

  const otherBundleApps = game.bundles.map(b => ({
    ...b,
    apps: b.apps.filter(a => a.appId !== game.appId),
  })).filter(b => b.apps.length > 0);

  return (
    <section className={styles.panel} aria-label="Related content">
      <button
        type="button"
        className={`${styles.header}${onToggle ? ` ${styles.headerClickable}` : ''}`}
        onClick={onToggle}
      >
        <span className={styles.title}>DLC &amp; Collections</span>
        <div className={styles.badges}>
          {isDlc && <span className={styles.badgeDlc}>DLC</span>}
          {hasDlc && <span className={styles.badgeCount}>{game.dlc.length} DLC</span>}
          {hasBundles && <span className={styles.badgeBundle}>Bundle</span>}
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
      </button>

      {!collapsed && (
        <div className={styles.body}>

          {/* ── Parent game link ── */}
          {isDlc && game.parentGame && (
            <div className={styles.parentBanner}>
              <span className={styles.parentLabel}>DLC for</span>
              <button
                className={styles.parentLink}
                onClick={() => navigate(`/game/${game.parentGame!.appId}`)}
              >
                {game.parentGame.name}
                <span className={styles.parentArrow}>→</span>
              </button>
            </div>
          )}
          {isDlc && !game.parentGame && (
            <div className={styles.parentBanner}>
              <span className={styles.parentLabel}>This is downloadable content</span>
            </div>
          )}

          {/* ── DLC list ── */}
          {hasDlc && (
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <span className={styles.sectionTitle}>DLC &amp; Editions</span>
                <span className={styles.sectionCount}>{game.dlc.length}</span>
                {dlcWithAltPublisher.length > 0 && (
                  <span className={styles.multiPubNote}>
                    {dlcWithAltPublisher.length} from different publisher
                    {dlcWithAltPublisher.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <ul className={styles.list}>
                {game.dlc.map(d => (
                  <li key={d.appId} className={styles.dlcItem}>
                    <a
                      className={styles.dlcLink}
                      href={`https://store.steampowered.com/app/${d.appId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {d.name}
                    </a>
                    {d.publisherInfo && (
                      <span className={styles.dlcPublisher}>
                        {d.publisherInfo.ticker ? (
                          <span className={styles.dlcTicker}>{d.publisherInfo.ticker}</span>
                        ) : (
                          <span className={styles.dlcPub}>{d.publisherInfo.publisher}</span>
                        )}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* ── Bundle / Collection ── */}
          {otherBundleApps.length > 0 && (
            <div className={styles.section}>
              {otherBundleApps.map(bundle => (
                <div key={bundle.packageId}>
                  <div className={styles.sectionHeader}>
                    <span className={styles.sectionTitle}>{bundle.name}</span>
                    <span className={styles.sectionCount}>{bundle.apps.length + 1} games</span>
                  </div>
                  <div className={styles.bundleGrid}>
                    {bundle.apps.slice(0, 12).map(a => (
                      <button
                        key={a.appId}
                        className={styles.bundleCard}
                        onClick={() => navigate(`/game/${a.appId}`)}
                      >
                        <img
                          className={styles.bundleThumb}
                          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${a.appId}/capsule_231x87.jpg`}
                          alt={a.name}
                          loading="lazy"
                          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                        <span className={styles.bundleName}>{a.name}</span>
                      </button>
                    ))}
                    {bundle.apps.length > 12 && (
                      <span className={styles.bundleMore}>+{bundle.apps.length - 12} more</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>
      )}
    </section>
  );
}
