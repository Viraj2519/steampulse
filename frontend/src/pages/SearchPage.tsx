import { useState, useRef, useEffect } from 'react';
import { useGameSearch, useGameDetails } from '../hooks/useGameData';
import { useStockData } from '../hooks/useStockData';
import { useNewsSentiment } from '../hooks/useSentiment';
import GameHealthPanel from '../components/GameHealthPanel';
import StockChart from '../components/StockChart';
import StockUnavailable from '../components/StockChart/StockUnavailable';
import SentimentPanel from '../components/SentimentPanel';
import AnalysisCard from '../components/AnalysisCard';
import { isPrivateStock, StockData } from '../types/stock';
import styles from './SearchPage.module.css';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data: searchResults, isFetching: isSearching } = useGameSearch(debouncedQuery);
  const { data: gameDetails, isLoading: isLoadingDetails, isError } = useGameDetails(selectedAppId);

  const ticker = gameDetails?.publisherInfo?.ticker ?? null;
  const publisher = gameDetails?.publisher ?? null;
  const gameName = gameDetails?.name ?? null;

  const { data: stockResponse, isLoading: isLoadingStock, isError: isStockError } = useStockData(ticker);

  const {
    data: newsData,
    isLoading: newsLoading,
    isError: newsError,
  } = useNewsSentiment(publisher, gameName);

  function handleSelect(appId: number, name: string) {
    setSelectedAppId(appId);
    setQuery(name);
    setDropdownOpen(false);
  }

  const showDropdown = dropdownOpen && searchResults && searchResults.length > 0 && !selectedAppId;
  const showStockSection = !!ticker && !isLoadingDetails;

  const liveStockData =
    stockResponse && !isPrivateStock(stockResponse) ? (stockResponse as StockData) : undefined;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.logo}>SteamPulse</h1>
        <p className={styles.tagline}>Publisher &amp; game health analysis</p>
      </header>

      <div className={styles.searchWrapper} ref={wrapperRef}>
        <div className={styles.searchBox}>
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Search a game or publisher..."
            value={query}
            autoComplete="off"
            onChange={e => {
              setQuery(e.target.value);
              setDropdownOpen(true);
              if (selectedAppId) setSelectedAppId(null);
            }}
            onFocus={() => setDropdownOpen(true)}
          />
          {isSearching && <span className={styles.spinner} aria-hidden="true" />}
        </div>

        {showDropdown && (
          <ul className={styles.dropdown} role="listbox">
            {searchResults.map(result => (
              <li key={result.appId} role="option" aria-selected={false}>
                <button
                  className={styles.dropdownButton}
                  onClick={() => handleSelect(result.appId, result.name)}
                >
                  {result.headerImage && (
                    <img className={styles.gameThumb} src={result.headerImage} alt="" />
                  )}
                  <span className={styles.gameName}>{result.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selectedAppId && (
        <div className={styles.panels}>
          {isLoadingDetails && <div className={styles.skeleton} aria-label="Loading..." />}
          {isError && (
            <div className={styles.errorCard}>
              Failed to load game data. Please try again.
            </div>
          )}

          {gameDetails && !isLoadingDetails && (
            <>
              <GameHealthPanel game={gameDetails} />

              {showStockSection && (
                <>
                  {isLoadingStock && <div className={styles.skeleton} aria-label="Loading stock data..." />}
                  {isStockError && (
                    <div className={styles.errorCard}>
                      Stock data unavailable. Rate limit may be reached.
                    </div>
                  )}
                  {stockResponse && !isLoadingStock && (
                    isPrivateStock(stockResponse)
                      ? <StockUnavailable />
                      : <StockChart data={liveStockData!} />
                  )}
                </>
              )}

              <SentimentPanel
                publisher={gameDetails.publisher}
                gameName={gameDetails.name}
                news={newsData}
                newsLoading={newsLoading}
                newsError={newsError}
              />

              <AnalysisCard
                game={gameDetails}
                stockData={liveStockData}
                newsSentimentAvg={newsData?.sentimentAvg ?? null}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
