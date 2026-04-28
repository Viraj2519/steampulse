import { FEATURED_GAMES, steamHeaderUrl } from '../../data/featuredGames';
import styles from './FeaturedGames.module.css';

interface Props {
  onSelect: (appId: number, name: string) => void;
}

export default function FeaturedGames({ onSelect }: Props) {
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Featured Titles — Publicly Traded Publishers</h2>
      <div className={styles.grid}>
        {FEATURED_GAMES.map((game) => (
          <button
            key={game.appId}
            className={styles.card}
            onClick={() => onSelect(game.appId, game.name)}
            aria-label={`Analyse ${game.name}`}
          >
            <img
              className={styles.cardImg}
              src={steamHeaderUrl(game.appId)}
              alt={game.name}
              loading="lazy"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className={styles.overlay}>
              <span className={styles.cardName}>{game.name}</span>
              <div className={styles.cardMeta}>
                <span className={styles.publisher}>{game.publisher}</span>
                <span className={styles.ticker}>
                  {game.ticker}
                  <span className={styles.exchange}> · {game.exchange}</span>
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
