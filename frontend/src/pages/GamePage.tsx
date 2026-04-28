import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useGameDetails } from '../hooks/useGameData';
import { useStockData } from '../hooks/useStockData';
import { useNewsSentiment } from '../hooks/useSentiment';
import { useEarnings } from '../hooks/useEarnings';
import { useWatchlist } from '../hooks/useWatchlist';
import { useLeaks } from '../hooks/useLeaks';
import GameHealthPanel from '../components/GameHealthPanel';
import StockChart from '../components/StockChart';
import StockUnavailable from '../components/StockChart/StockUnavailable';
import SentimentPanel from '../components/SentimentPanel';
import SignalHeatmap, { SignalCell } from '../components/SignalHeatmap';
import EarningsTimeline from '../components/EarningsTimeline';
import ReportPanel from '../components/ReportPanel';
import LeakModule from '../components/LeakModule';
import { isPrivateStock, StockData } from '../types/stock';
import { NewsSentimentData } from '../types/sentiment';
import { GameDetails } from '../types/game';
import { formatPlayerDelta } from '../utils/formatters';
import { steamHeaderUrl } from '../data/featuredGames';
import styles from './GamePage.module.css';

type PanelKey = 'gameHealth' | 'signals' | 'stock' | 'stock2' | 'news' | 'earnings' | 'leaks' | 'analysis';

function buildSignalCells(
  game: GameDetails,
  stockData: StockData | undefined,
  newsData: NewsSentimentData | undefined,
): SignalCell[] {
  return [
    {
      label: 'Review Score',
      value: `${game.reviewScore}%`,
      signal: game.reviewScore >= 80 ? 'positive' : game.reviewScore >= 60 ? 'neutral' : 'negative',
    },
    {
      label: 'Player Trend',
      value: game.playerCountDelta !== null ? formatPlayerDelta(game.playerCountDelta) : '—',
      signal: game.playerCountDelta === null ? 'na'
        : game.playerCountDelta > 5 ? 'positive'
        : game.playerCountDelta < -5 ? 'negative'
        : 'neutral',
    },
    {
      label: 'Patch Activity',
      value: `${game.patches.length} / 30d`,
      signal: game.patches.length >= 3 ? 'positive' : game.patches.length >= 1 ? 'neutral' : 'negative',
    },
    {
      label: 'News Sentiment',
      value: !newsData ? '—' : newsData.sentimentAvg > 0.1 ? 'Positive' : newsData.sentimentAvg < -0.1 ? 'Negative' : 'Neutral',
      signal: !newsData ? 'na' : newsData.sentimentAvg > 0.1 ? 'positive' : newsData.sentimentAvg < -0.1 ? 'negative' : 'neutral',
    },
    {
      label: 'RSI-14',
      value: stockData?.rsi14 != null ? `${stockData.rsi14}` : '—',
      signal: stockData?.rsi14 == null ? 'na'
        : stockData.rsi14 < 30 ? 'positive'
        : stockData.rsi14 > 70 ? 'negative'
        : 'neutral',
    },
    {
      label: 'Stock 30D',
      value: stockData?.delta30d != null
        ? `${stockData.delta30d > 0 ? '+' : ''}${stockData.delta30d}%`
        : '—',
      signal: stockData?.delta30d == null ? 'na'
        : stockData.delta30d > 5 ? 'positive'
        : stockData.delta30d < -5 ? 'negative'
        : 'neutral',
    },
  ];
}

export default function GamePage() {
  const { appId: appIdStr } = useParams<{ appId: string }>();
  const appId = parseInt(appIdStr ?? '', 10);
  const navigate = useNavigate();
  const { add, remove, has } = useWatchlist();

  const [collapsed, setCollapsed] = useState<Record<PanelKey, boolean>>({
    gameHealth: false,
    signals: false,
    stock: false,
    stock2: false,
    news: false,
    earnings: false,
    leaks: false,
    analysis: false,
  });

  function toggle(key: PanelKey) {
    setCollapsed(prev => ({ ...prev, [key]: !prev[key] }));
  }

  const { data: gameDetails, isLoading, isError } = useGameDetails(isNaN(appId) ? null : appId);
  const ticker = gameDetails?.publisherInfo?.ticker ?? null;
  const publisher = gameDetails?.publisher ?? null;
  const gameName = gameDetails?.name ?? null;

  const { data: stockResponse, isLoading: isLoadingStock, isError: isStockError } = useStockData(ticker);

  // Secondary ticker: first DLC whose publisher has a different tracked stock
  const secondaryTicker = gameDetails?.dlc.find(
    d => d.publisherInfo?.ticker && d.publisherInfo.ticker !== ticker
  )?.publisherInfo ?? null;
  const { data: stockResponse2, isLoading: isLoadingStock2 } = useStockData(secondaryTicker?.ticker ?? null);

  const { data: newsData, isLoading: newsLoading, isError: newsError } = useNewsSentiment(publisher, gameName);
  const { data: earningsData, isLoading: earningsLoading } = useEarnings(ticker);
  const { data: leaksData } = useLeaks(publisher);

  const liveStockData = stockResponse && !isPrivateStock(stockResponse) ? (stockResponse as StockData) : undefined;
  const liveStockData2 = stockResponse2 && !isPrivateStock(stockResponse2) ? (stockResponse2 as StockData) : undefined;
  const inWatchlist = isNaN(appId) ? false : has(appId);

  function toggleWatchlist() {
    if (!gameDetails) return;
    if (inWatchlist) {
      remove(appId);
    } else {
      add({
        appId,
        name: gameDetails.name,
        headerImage: steamHeaderUrl(appId),
        publisher: gameDetails.publisher,
      });
    }
  }

  if (isNaN(appId)) {
    return (
      <div className={styles.page}>
        <div className={styles.topBar}>
          <p className={styles.error}>Invalid game ID.</p>
          <Link to="/" className={styles.back}>← Back</Link>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.topBar}>
          <button className={styles.back} onClick={() => navigate(-1)}>← Back</button>
        </div>
        <div className={styles.columns}>
          <div className={styles.column}>
            <div className={styles.skeleton} />
            <div className={styles.skeleton} />
          </div>
          <div className={styles.column}>
            <div className={styles.skeleton} />
            <div className={styles.skeleton} />
            <div className={styles.skeleton} />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !gameDetails) {
    return (
      <div className={styles.page}>
        <div className={styles.topBar}>
          <button className={styles.back} onClick={() => navigate(-1)}>← Back</button>
        </div>
        <div className={styles.errorCard}>Failed to load game data. Please try again.</div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <button className={styles.back} onClick={() => navigate(-1)}>← Back</button>
        <button
          className={`${styles.watchBtn} ${inWatchlist ? styles.watchBtnActive : ''}`}
          onClick={toggleWatchlist}
        >
          {inWatchlist ? '★ Watchlisted' : '☆ Add to Watchlist'}
        </button>
      </div>

      <div className={styles.columns}>
        {/* Left column: game info + signal heatmap */}
        <div className={styles.column}>
          <div className={collapsed.gameHealth ? styles.slotCompact : styles.slot}>
            <GameHealthPanel
              game={gameDetails}
              collapsed={collapsed.gameHealth}
              onToggle={() => toggle('gameHealth')}
            />
          </div>
          <div className={collapsed.signals ? styles.slotCompact : styles.slot}>
            <SignalHeatmap
              cells={buildSignalCells(gameDetails, liveStockData, newsData)}
              collapsed={collapsed.signals}
              onToggle={() => toggle('signals')}
            />
          </div>

        </div>

        {/* Right column: stock, news, analysis */}
        <div className={styles.column}>
          <div className={collapsed.stock ? styles.slotCompact : styles.slot}>
            {ticker ? (
              <>
                {isLoadingStock && <div className={styles.skeleton} />}
                {isStockError && <div className={styles.errorCard}>Stock data unavailable.</div>}
                {stockResponse && !isLoadingStock && (
                  isPrivateStock(stockResponse)
                    ? <StockUnavailable />
                    : <StockChart
                        data={liveStockData!}
                        collapsed={collapsed.stock}
                        onToggle={() => toggle('stock')}
                      />
                )}
              </>
            ) : (
              <StockUnavailable />
            )}
          </div>

          {/* Dual stock: DLC publisher has a different tracked ticker */}
          {secondaryTicker?.ticker && (
            <div className={collapsed.stock2 ? styles.slotCompact : styles.slot}>
              <div className={styles.dualStockLabel}>
                <span className={styles.dualStockBadge}>DLC Publisher</span>
                <span className={styles.dualStockName}>{secondaryTicker.publisher}</span>
                <span className={styles.dualStockTicker}>{secondaryTicker.ticker}</span>
              </div>
              {isLoadingStock2 && <div className={styles.skeleton} />}
              {liveStockData2 && !isLoadingStock2 && (
                <StockChart
                  data={liveStockData2}
                  collapsed={collapsed.stock2}
                  onToggle={() => toggle('stock2')}
                />
              )}
            </div>
          )}

          <div className={collapsed.news ? styles.slotCompact : styles.slot}>
            <SentimentPanel
              publisher={gameDetails.publisher}
              gameName={gameDetails.name}
              news={newsData}
              newsLoading={newsLoading}
              newsError={newsError}
              collapsed={collapsed.news}
              onToggle={() => toggle('news')}
            />
          </div>

          <div className={collapsed.earnings ? styles.slotCompact : styles.slot}>
            <EarningsTimeline
              data={earningsData}
              isLoading={earningsLoading}
              collapsed={collapsed.earnings}
              onToggle={() => toggle('earnings')}
            />
          </div>

          <div className={collapsed.leaks ? styles.slotCompact : styles.slot}>
            <LeakModule
              publisher={gameDetails.publisher}
              collapsed={collapsed.leaks}
              onToggle={() => toggle('leaks')}
            />
          </div>

          <div className={collapsed.analysis ? styles.slotCompact : styles.slot}>
            <ReportPanel
              game={gameDetails}
              stockData={liveStockData}
              newsSentimentAvg={newsData?.sentimentAvg ?? null}
              earningsData={earningsData}
              activeLeaks={leaksData?.leaks ?? []}
              collapsed={collapsed.analysis}
              onToggle={() => toggle('analysis')}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
