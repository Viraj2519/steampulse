import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useGameSearch } from '../hooks/useGameData';
import { useLatestNews } from '../hooks/useLatestNews';
import { useTrending } from '../hooks/useTrending';
import { useWatchlist } from '../hooks/useWatchlist';
import NewsGrid from '../components/NewsGrid';
import WatchlistPanel from '../components/WatchlistPanel';
import { steamHeaderUrl } from '../data/featuredGames';
import styles from './SearchPage.module.css';

type Tab = 'trending' | 'news' | 'watchlist';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('trending');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { items: watchlist, remove: removeFromWatchlist } = useWatchlist();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const { data: searchResults, isFetching: isSearching } = useGameSearch(debouncedQuery);
  const { data: latestNews, isLoading: latestLoading } = useLatestNews();
  const { data: trending, isLoading: trendingLoading } = useTrending();

  function handleSelect(appId: number) {
    navigate(`/game/${appId}`);
  }

  const showDropdown = dropdownOpen && !!searchResults?.length;

  return (
    <div className={styles.page}>

      {/* ── HERO ─────────────────────────────────────────────── */}
      <header className={styles.heroHeader}>
        {/* Animated icon — div rings avoid SVG transform-origin issues */}
        <motion.div
          className={styles.iconWrap}
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          aria-hidden="true"
        >
          {/* CSS-animated rotating rings (local @keyframes) */}
          <div className={styles.ringOuter} />
          <div className={styles.ringMiddle} />

          {/* Framer Motion pulse glow */}
          <motion.div
            style={{
              position: 'absolute',
              width: 28,
              height: 28,
              borderRadius: '50%',
              background: 'rgba(79,142,247,0.18)',
            }}
            animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* Framer Motion breathing core */}
          <motion.div
            style={{
              position: 'absolute',
              width: 16,
              height: 16,
              borderRadius: '50%',
              background: 'var(--accent-blue)',
            }}
            animate={{ scale: [1, 0.82, 1] }}
            transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* Static center dot */}
          <div
            style={{
              position: 'absolute',
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.92)',
            }}
          />
        </motion.div>

        <motion.h1
          className={styles.heroLogo}
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.15, ease: 'easeOut' }}
        >
          SteamPulse
        </motion.h1>
        <motion.p
          className={styles.tagline}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          Publisher &amp; game health analysis
        </motion.p>
      </header>

      {/* ── BI NAV ───────────────────────────────────────────── */}
      <div className={styles.biNav}>
        <Link to="/leaderboard" className={styles.biNavBtn}>
          <span className={styles.biNavIcon}>🏆</span> Leaderboard
        </Link>
        <Link to="/compare" className={styles.biNavBtn}>
          <span className={styles.biNavIcon}>⚖️</span> Compare
        </Link>
      </div>

      {/* ── SEARCH ───────────────────────────────────────────── */}
      <div className={styles.searchWrapper} ref={wrapperRef}>
        <div className={styles.searchBox}>
          <svg className={styles.searchIcon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Search a game or publisher..."
            value={query}
            autoComplete="off"
            onChange={e => { setQuery(e.target.value); setDropdownOpen(true); }}
            onFocus={() => setDropdownOpen(true)}
          />
          {isSearching && <span className={styles.spinner} aria-hidden="true" />}
        </div>

        {showDropdown && (
          <ul className={styles.dropdown} role="listbox">
            {searchResults!.map(r => (
              <li key={r.appId} role="option" aria-selected={false}>
                <button className={styles.dropdownButton} onClick={() => handleSelect(r.appId)}>
                  {r.headerImage && <img className={styles.gameThumb} src={r.headerImage} alt="" />}
                  <span className={styles.gameName}>{r.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ── TAB BAR ──────────────────────────────────────────── */}
      <div className={styles.tabBar} role="tablist">
        {(['trending', 'news', 'watchlist'] as Tab[]).map(tab => (
          <button
            key={tab}
            role="tab"
            aria-selected={activeTab === tab}
            className={`${styles.tabBtn} ${activeTab === tab ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'trending' ? 'Top Sellers' : tab === 'news' ? 'Gaming News' : `Watchlist (${watchlist.length})`}
          </button>
        ))}
      </div>

      {/* ── TAB CONTENT ──────────────────────────────────────── */}
      <div className={styles.tabContent}>
        {activeTab === 'trending' && (
          <>
            <h2 className={styles.sectionTitle}>Steam Top Sellers Right Now</h2>
            {trendingLoading && (
              <div className={styles.trendingGrid}>
                {Array.from({ length: 8 }).map((_, i) => <div key={i} className={styles.trendingSkelly} />)}
              </div>
            )}
            {trending && (
              <div className={styles.trendingGrid}>
                {trending.map(g => (
                  <button key={g.id} className={styles.trendingCard} onClick={() => handleSelect(g.id)}>
                    <img
                      className={styles.trendingImg}
                      src={g.header_image || steamHeaderUrl(g.id)}
                      alt={g.name}
                      loading="lazy"
                      onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                    <div className={styles.trendingOverlay}>
                      <span className={styles.trendingName}>{g.name}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'news' && (
          <>
            <h2 className={styles.sectionTitle}>Latest Gaming News</h2>
            <NewsGrid headlines={latestNews?.headlines} isLoading={latestLoading} />
          </>
        )}

        {activeTab === 'watchlist' && (
          <WatchlistPanel
            items={watchlist}
            onSelect={(appId) => navigate(`/game/${appId}`)}
            onRemove={removeFromWatchlist}
          />
        )}
      </div>
    </div>
  );
}
