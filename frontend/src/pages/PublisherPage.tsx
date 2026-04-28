import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { useStockData } from '../hooks/useStockData';
import { useNewsSentiment } from '../hooks/useSentiment';
import { useSignalHistory } from '../hooks/useSignalHistory';
import StockChart from '../components/StockChart';
import StockUnavailable from '../components/StockChart/StockUnavailable';
import SentimentPanel from '../components/SentimentPanel';
import Sparkline from '../components/Sparkline';
import { isPrivateStock, StockData } from '../types/stock';
import { API_BASE } from '../utils/constants';
import { steamHeaderUrl } from '../data/featuredGames';
import styles from './PublisherPage.module.css';

interface PublisherInfo {
  publisher: string;
  ticker: string | null;
  exchange: string | null;
  isPrivate: boolean;
}

interface DBGame {
  appId: number;
  name: string;
  currentPlayers: number;
  reviewScore: number;
}

type PanelKey = 'stock' | 'news';

export default function PublisherPage() {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const encodedName = encodeURIComponent(name ?? '');

  const [collapsed, setCollapsed] = useState<Record<PanelKey, boolean>>({
    stock: false,
    news: false,
  });

  function toggle(key: PanelKey) {
    setCollapsed(prev => ({ ...prev, [key]: !prev[key] }));
  }

  const { data: pubInfo, isLoading: pubLoading, isError: pubError } = useQuery<PublisherInfo>({
    queryKey: ['publisher-info', name],
    queryFn: async () => {
      const { data } = await axios.get(`${API_BASE}/api/publisher/${encodedName}`);
      return data;
    },
    enabled: !!name,
    staleTime: Infinity,
    retry: false,
  });

  const { data: portfolio, isLoading: portfolioLoading } = useQuery<DBGame[]>({
    queryKey: ['publisher-portfolio', name],
    queryFn: async () => {
      const { data } = await axios.get(`${API_BASE}/api/publisher/${encodedName}/portfolio`);
      return data;
    },
    enabled: !!name,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const ticker = pubInfo?.ticker ?? null;
  const { data: stockResponse, isLoading: stockLoading } = useStockData(ticker);
  const { data: newsData, isLoading: newsLoading, isError: newsError } = useNewsSentiment(
    pubInfo?.publisher ?? null,
  );

  const liveStock = stockResponse && !isPrivateStock(stockResponse) ? (stockResponse as StockData) : undefined;

  const { data: playerHistory } = useSignalHistory(pubInfo?.publisher ?? null, 'player_count', 30);
  const sparkValues = playerHistory?.map(p => p.value) ?? [];

  if (pubLoading) {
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
          </div>
        </div>
      </div>
    );
  }

  if (pubError || !pubInfo) {
    return (
      <div className={styles.page}>
        <div className={styles.topBar}>
          <button className={styles.back} onClick={() => navigate(-1)}>← Back</button>
        </div>
        <p className={styles.notFound}>Publisher not found in database.</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <button className={styles.back} onClick={() => navigate(-1)}>← Back</button>
        <div className={styles.headerLeft}>
          <span className={styles.title}>{pubInfo.publisher}</span>
          <span className={styles.subtitle}>Publisher health dashboard</span>
        </div>
        {pubInfo.ticker ? (
          <span className={styles.ticker}>
            {pubInfo.ticker}
            <span className={styles.exchange}> · {pubInfo.exchange}</span>
          </span>
        ) : (
          <span className={styles.privateTag}>Private</span>
        )}
      </div>

      <div className={styles.columns}>
        {/* Left column: stock chart + sentiment panel */}
        <div className={styles.column}>
          <div className={collapsed.stock ? styles.slotCompact : styles.slot}>
            {ticker ? (
              <>
                {stockLoading && <div className={styles.skeleton} />}
                {stockResponse && !stockLoading && (
                  isPrivateStock(stockResponse)
                    ? <StockUnavailable />
                    : <StockChart
                        data={liveStock!}
                        collapsed={collapsed.stock}
                        onToggle={() => toggle('stock')}
                      />
                )}
              </>
            ) : (
              <StockUnavailable />
            )}
          </div>

          <div className={collapsed.news ? styles.slotCompact : styles.slot}>
            <SentimentPanel
              publisher={pubInfo.publisher}
              gameName={null}
              news={newsData}
              newsLoading={newsLoading}
              newsError={newsError}
              collapsed={collapsed.news}
              onToggle={() => toggle('news')}
            />
          </div>
        </div>

        {/* Right column: game portfolio */}
        <div className={styles.column}>
          <div className={styles.slot}>
            <div className={styles.portfolioPanel}>
              <div className={styles.portfolioHeader}>
                <span className={styles.portfolioTitle}>Games in Database</span>
                {sparkValues.length >= 2 && (
                  <div className={styles.sparkWrap}>
                    <span className={styles.sparkLabel}>30d player trend</span>
                    <Sparkline data={sparkValues} width={100} height={30} color="auto" />
                  </div>
                )}
              </div>
              <div className={styles.portfolioBody}>
                {portfolioLoading && (
                  <div className={styles.gameGrid}>
                    {Array.from({ length: 6 }).map((_, i) => <div key={i} className={styles.gameSkelly} />)}
                  </div>
                )}
                {!portfolioLoading && (!portfolio || portfolio.length === 0) && (
                  <p className={styles.empty}>
                    No games tracked yet — search for a game from this publisher to add it.
                  </p>
                )}
                {portfolio && portfolio.length > 0 && (
                  <div className={styles.gameGrid}>
                    {portfolio.map(g => (
                      <button key={g.appId} className={styles.gameCard} onClick={() => navigate(`/game/${g.appId}`)}>
                        <img
                          className={styles.gameImg}
                          src={steamHeaderUrl(g.appId)}
                          alt={g.name}
                          loading="lazy"
                          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                        <div className={styles.gameOverlay}>
                          <span className={styles.gameName}>{g.name}</span>
                          <div className={styles.gameMeta}>
                            <span className={styles.gameReview}>{g.reviewScore}% positive</span>
                            <span className={styles.gamePlayers}>{g.currentPlayers.toLocaleString()} playing</span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
