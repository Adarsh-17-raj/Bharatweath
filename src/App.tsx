import React, { useState, useEffect, useMemo } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  PieChart as PieChartIcon, 
  Wallet, 
  RefreshCw, 
  ChevronRight, 
  X,
  Plus, 
  Search,
  BrainCircuit,
  ArrowUpRight,
  ArrowDownRight,
  LayoutDashboard,
  Briefcase,
  History,
  Settings,
  Bell,
  LogOut,
  Download,
  Moon,
  Sun,
  Newspaper,
  Shield,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip,
  BarChart,
  Bar
} from 'recharts';
import { GoogleGenAI, Type } from "@google/genai";
import { Stock, PortfolioSummary, Recommendation, MarketTrend, MarketNews, RiskProfile, RebalanceRecommendation } from './types';
import { auth, db } from './firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';

// Mock initial data
const INITIAL_PORTFOLIO: Stock[] = [
  { symbol: 'RELIANCE', name: 'Reliance Industries', shares: 50, avgCost: 2450.00, currentPrice: 2943.40, changePercent: 1.2, sector: 'Energy & Retail' },
  { symbol: 'TCS', name: 'Tata Consultancy Services', shares: 25, avgCost: 3800.00, currentPrice: 3952.60, changePercent: -0.4, sector: 'Technology' },
  { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd.', shares: 100, avgCost: 1550.00, currentPrice: 1472.63, changePercent: -2.4, sector: 'Finance' },
  { symbol: 'INFY', name: 'Infosys Limited', shares: 80, avgCost: 1420.00, currentPrice: 1543.40, changePercent: 4.5, sector: 'Technology' },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd.', shares: 150, avgCost: 980.15, currentPrice: 1081.90, changePercent: 0.8, sector: 'Finance' },
];

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

const MARKET_NEWS: MarketNews[] = [
  {
    id: '1',
    title: 'RBI Repo Rate Decision',
    summary: 'The Reserve Bank of India maintains the repo rate at 6.5% for the seventh consecutive meeting, focusing on cooling inflation towards the 4% target.',
    category: 'Policy',
    impact: 'High',
    date: '2024-04-24'
  },
  {
    id: '2',
    title: 'NIFTY IT Volatility',
    summary: 'Global tech earnings guidance triggers a 2.5% sell-off in major Indian IT firms, raising concerns about near-term demand environment.',
    category: 'Volatility',
    impact: 'Medium',
    date: '2024-04-23'
  },
  {
    id: '3',
    title: 'Green Energy Investment',
    summary: 'A consortium of foreign sovereign wealth funds announces a $2.5 billion investment plan for India solar and wind energy projects over the next 3 years.',
    category: 'Investment',
    impact: 'High',
    date: '2024-04-22'
  },
  {
    id: '4',
    title: 'Gold Near All-Time Highs',
    summary: 'Precious metals continue their upward trajectory in MCX as a hedge against rising geopolitical tensions in the Middle East.',
    category: 'Global',
    impact: 'Medium',
    date: '2024-04-21'
  },
  {
    id: '5',
    title: 'SEBI F&O Regulation Update',
    summary: 'The securities regulator is reviewing derivative trading norms to curb excessive speculative activity by retail participants.',
    category: 'Policy',
    impact: 'High',
    date: '2024-04-20'
  },
  {
    id: '6',
    title: 'EV Sector Growth Projections',
    summary: 'Automotive sector analysts upgrade growth forecasts for Indian EV players as charging infrastructure rollout accelerates across tier-1 cities.',
    category: 'Sector',
    impact: 'Medium',
    date: '2024-04-19'
  }
];

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function App() {
  const [portfolio, setPortfolio] = useState<Stock[]>(INITIAL_PORTFOLIO);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginForm, setLoginForm] = useState({ email: '', password: '', confirmPassword: '' });
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [showAddStock, setShowAddStock] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [isBrokerConnected, setIsBrokerConnected] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [newStock, setNewStock] = useState({
    symbol: '',
    name: '',
    shares: 0,
    avgCost: 0,
    sector: 'Technology'
  });
  const [activeTab, setActiveTab] = useState<'dashboard' | 'portfolio' | 'history' | 'search' | 'notifications' | 'settings'>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiSearchResponse, setAiSearchResponse] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [expertAdvice, setExpertAdvice] = useState<string | null>(null);
  const [isExpertLoading, setIsExpertLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [riskProfile, setRiskProfile] = useState<RiskProfile>('Moderate');
  const [rebalanceAdvice, setRebalanceAdvice] = useState<RebalanceRecommendation[] | null>(null);
  const [isRebalancing, setIsRebalancing] = useState(false);
  const [history, setHistory] = useState([
    { id: 1, type: 'BUY', symbol: 'RELIANCE', units: 10, price: 2850, date: '2024-04-20' },
    { id: 2, type: 'SELL', symbol: 'TCS', units: 5, price: 4010, date: '2024-04-18' },
    { id: 3, type: 'BUY', symbol: 'HDFCBANK', units: 20, price: 1420, date: '2024-04-15' },
  ]);

  const BROKER_MOCK_DATA: Stock[] = [
    { symbol: 'ADANIENT', name: 'Adani Enterprises Ltd.', shares: 40, avgCost: 3100.00, currentPrice: 3245.50, changePercent: 1.5, sector: 'Energy' },
    { symbol: 'BHARTIARTL', name: 'Bharti Airtel Ltd.', shares: 200, avgCost: 1100.00, currentPrice: 1242.30, changePercent: 0.9, sector: 'Telecom' },
    { symbol: 'TITAN', name: 'Titan Company Ltd.', shares: 30, avgCost: 3500.00, currentPrice: 3621.10, changePercent: -0.5, sector: 'Consumer Goods' },
    { symbol: 'SBIN', name: 'State Bank of India', shares: 500, avgCost: 720.00, currentPrice: 778.40, changePercent: 1.2, sector: 'Finance' },
  ];

  const MARKET_TICKER = [
    { symbol: 'NIFTY 50', price: 22419.65, change: 0.75, mcap: '—', high52: 22526.60, low52: 18060.40 },
    { symbol: 'SENSEX', price: 73878.15, change: 1.12, mcap: '—', high52: 74245.17, low52: 59412.81 },
    { symbol: 'RELIANCE', price: 2943.40, change: 1.2, mcap: '19.8T', high52: 3024.90, low52: 2210.30 },
    { symbol: 'TCS', price: 3952.60, change: -0.4, mcap: '14.3T', high52: 4254.75, low52: 3070.20 },
    { symbol: 'HDFCBANK', price: 1472.63, change: -2.4, mcap: '11.2T', high52: 1757.50, low52: 1363.55 },
    { symbol: 'INFY', price: 1543.40, change: 4.5, mcap: '6.4T', high52: 1733.00, low52: 1215.00 },
    { symbol: 'ICICIBANK', price: 1081.90, change: 0.8, mcap: '7.6T', high52: 1113.60, low52: 834.05 },
    { symbol: 'ADANIENT', price: 3245.50, change: 1.5, mcap: '3.7T', high52: 3345.00, low52: 1572.00 },
    { symbol: 'BHARTIARTL', price: 1242.30, change: 0.9, mcap: '7.1T', high52: 1286.00, low52: 741.00 },
    { symbol: 'TITAN', price: 3621.10, change: -0.5, mcap: '3.2T', high52: 3886.95, low52: 2512.00 },
  ];

  const handleSyncBroker = async () => {
    if (!isBrokerConnected) return;
    setIsSyncing(true);
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 2000));
    setPortfolio(prev => {
      // Merge unique stocks from broker
      const existingSymbols = new Set(prev.map(s => s.symbol));
      const newStocks = BROKER_MOCK_DATA.filter(s => !existingSymbols.has(s.symbol));
      return [...prev, ...newStocks];
    });
    setIsSyncing(false);
  };

  const handleAiSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Act as a senior financial advisor for BharatWealth. User Query: "${searchQuery}"
        
        If the user asks if it is the "right time to buy" or "right time to invest" (e.g. in gold, a stock, or sector), 
        analyze current market trends and provide 2-3 lines of expert advice explaining the situation.
        Keep it professional, concise, and jargon-free for a beginner. 
        Always focus on risk management and Indian market context (NSE/BSE/Global Gold rates).`,
      });
      
      setAiSearchResponse(response.text || "I found some insights but couldn't summarize them. Try a different query.");
    } catch (error) {
      console.error("AI Search Error:", error);
      setAiSearchResponse("Market intelligence failed to load. Please try again.");
    } finally {
      setIsSearching(false);
    }
  };

  const getAIRebalancingAdvice = async () => {
    setIsRebalancing(true);
    setRebalanceAdvice(null);
    try {
      const portfolioContext = portfolio.map(s => `${s.shares} shares of ${s.symbol} (${s.name}) in ${s.sector} sector`).join(', ');
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze this Indian stock portfolio for a "${riskProfile}" risk profile. 
        Portfolio: ${portfolioContext}. 
        Current Market Context: NIFTY 50 at 22419, high volatility in IT, strong green energy momentum.
        Suggest a rebalancing strategy (BUY/SELL/HOLD) to optimize for the ${riskProfile} profile.
        A Conservative profile should favor Finance and Blue chips.
        An Aggressive profile should favor Technology, Green Energy and high-growth sectors.
        A Moderate profile should be balanced.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                symbol: { type: Type.STRING },
                action: { type: Type.STRING, enum: ['BUY', 'SELL', 'HOLD'] },
                units: { type: Type.NUMBER, description: "Number of shares to buy or sell" },
                reason: { type: Type.STRING }
              },
              required: ['symbol', 'action', 'units', 'reason']
            }
          }
        }
      });

      const advice = JSON.parse(response.text || "[]");
      setRebalanceAdvice(advice);
    } catch (error) {
      console.error("AI Rebalancing Error:", error);
      setError("Failed to generate AI rebalancing advice.");
    } finally {
      setIsRebalancing(false);
    }
  };

  const applyRebalancing = () => {
    if (!rebalanceAdvice) return;

    setPortfolio(prev => {
      let updatedPortfolio = [...prev];
      const newTransactions: any[] = [];

      rebalanceAdvice.forEach(rec => {
        if (rec.action === 'HOLD' || rec.units === 0) return;

        const stockIndex = updatedPortfolio.findIndex(s => s.symbol === rec.symbol);
        
        if (rec.action === 'BUY') {
          // Find stock price from ticker or current portfolio
          const tickerStock = MARKET_TICKER.find(t => t.symbol === rec.symbol);
          const price = tickerStock ? tickerStock.price : (updatedPortfolio[stockIndex]?.currentPrice || 1000);
          
          if (stockIndex >= 0) {
            const current = updatedPortfolio[stockIndex];
            const newTotalShares = current.shares + rec.units;
            const newAvgCost = ((current.shares * current.avgCost) + (rec.units * price)) / newTotalShares;
            updatedPortfolio[stockIndex] = {
              ...current,
              shares: newTotalShares,
              avgCost: newAvgCost
            };
          } else {
            // New stock
            updatedPortfolio.push({
              symbol: rec.symbol,
              name: rec.symbol,
              shares: rec.units,
              avgCost: price,
              currentPrice: price,
              changePercent: 0,
              sector: 'Diversified'
            });
          }
          newTransactions.push({ id: Date.now() + Math.random(), type: 'BUY', symbol: rec.symbol, units: rec.units, price, date: new Date().toISOString().split('T')[0] });
        } else if (rec.action === 'SELL' && stockIndex >= 0) {
          const current = updatedPortfolio[stockIndex];
          const unitsToSell = Math.min(current.shares, rec.units);
          if (unitsToSell > 0) {
            updatedPortfolio[stockIndex] = {
              ...current,
              shares: current.shares - unitsToSell
            };
            newTransactions.push({ id: Date.now() + Math.random(), type: 'SELL', symbol: rec.symbol, units: unitsToSell, price: current.currentPrice, date: new Date().toISOString().split('T')[0] });
          }
        }
      });

      // Filter out zero share stocks
      updatedPortfolio = updatedPortfolio.filter(s => s.shares > 0);
      
      setHistory(h => [...newTransactions, ...h]);
      return updatedPortfolio;
    });

    setRebalanceAdvice(null);
  };

  // Handle scroll for sticky nav
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 100);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Market Simulation Effect
  useEffect(() => {
    let interval: any;
    if (isLive) {
      interval = setInterval(() => {
        setPortfolio(prev => prev.map(stock => {
          const voltaility = 0.005; // 0.5% max change per tick
          const change = 1 + (Math.random() * voltaility * 2 - voltaility);
          const newPrice = stock.currentPrice * change;
          const newChangePercent = ((newPrice - stock.avgCost) / stock.avgCost) * 100;
          return {
            ...stock,
            currentPrice: newPrice,
            changePercent: Number(newChangePercent.toFixed(2))
          };
        }));
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [isLive]);

  // Calculate Summary
  const summary = useMemo((): PortfolioSummary => {
    let totalValue = 0;
    let totalCost = 0;
    let dailyGains = 0;

    portfolio.forEach(s => {
      const value = s.shares * s.currentPrice;
      const cost = s.shares * s.avgCost;
      totalValue += value;
      totalCost += cost;
      dailyGains += (value * (s.changePercent / 100));
    });

    const totalChange = totalValue - totalCost;
    const totalChangePercent = totalCost !== 0 ? (totalChange / totalCost) * 100 : 0;

    return { totalValue, totalChange, totalChangePercent, dailyGains };
  }, [portfolio]);

  const handleAddStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStock.symbol || !newStock.shares) return;

    const avgCost = currency === 'USD' ? newStock.avgCost * 83 : newStock.avgCost;

    const stockToAdd: Stock = {
      ...newStock,
      avgCost,
      currentPrice: avgCost, // Start price at cost for new entries
      changePercent: 0,
    };

    setPortfolio(prev => [...prev, stockToAdd]);
    setNewStock({ symbol: '', name: '', shares: 0, avgCost: 0, sector: 'Technology' });
    setShowAddStock(false);
    
    // Add to history
    setHistory(prev => [{ id: Date.now(), type: 'BUY', symbol: stockToAdd.symbol, units: stockToAdd.shares, price: stockToAdd.avgCost, date: new Date().toISOString().split('T')[0] }, ...prev]);
  };
  
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setError(null);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, loginForm.email, loginForm.password);
      } else {
        if (loginForm.password !== loginForm.confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const userCredential = await createUserWithEmailAndPassword(auth, loginForm.email, loginForm.password);
        // Create user profile in Firestore
        await setDoc(doc(db, 'users', userCredential.user.uid), {
          uid: userCredential.user.uid,
          email: userCredential.user.email,
          createdAt: new Date().toISOString()
        });
      }
    } catch (err: any) {
      console.error("Auth Error:", err);
      if (err.code === 'auth/operation-not-allowed') {
        setError("Firebase Error: Email/Password auth is not enabled. Go to Firebase Console > Authentication > Sign-in method and enable it.");
      } else {
        setError(err.message);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Logout Error:", err);
    }
  };

  const exportToCSV = (data: any[], filename: string) => {
    if (data.length === 0) return;
    
    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map(row => headers.map(header => JSON.stringify(row[header])).join(','))
    ];
    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const allocationData = portfolio.map(s => ({
    name: s.symbol,
    value: s.shares * s.currentPrice
  }));

  const formatCurrency = (value: number) => {
    const isUSD = currency === 'USD';
    const convertedValue = isUSD ? value / 83 : value;
    return new Intl.NumberFormat(isUSD ? 'en-US' : 'en-IN', {
      style: 'currency',
      currency: isUSD ? 'USD' : 'INR',
      maximumFractionDigits: isUSD ? 2 : 0,
    }).format(convertedValue);
  };

  const fetchAiAdvice = async () => {
    setIsAiLoading(true);
    try {
      const isUSD = currency === 'USD';
      const portfolioString = portfolio.map(s => 
        `${s.symbol}: ${s.shares} shares @ avg ${formatCurrency(s.avgCost)}, current ${formatCurrency(s.currentPrice)} (${s.sector})`
      ).join('\n');

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `I am an AI Asset Management Agent specializing in the Indian Stock Market (NSE/BSE). My portfolio is currently displayed in ${currency}. Here is my current portfolio:
        ${portfolioString}
        
        Please analyze this portfolio considering current Indian market trends (NIFTY 50 context) and provide specific, professional advice on rebalancing. 
        Focus on:
        1. Sector diversification (e.g., Banking, IT, Energy, FMCG).
        2. Identifying underperforming or overvalued Indian large-cap stocks.
        3. Specific BUY or SELL recommendations for rebalancing this portfolio in the Indian context.
        4. Brief rationale based on recent Indian economic outlook or corporate earnings.
        
        Keep the response professional, concise, and structured with bullet points.`,
      });

      setAiAdvice(response.text || "I'm currently analyzing Indian markets. Please try again in a moment.");
    } catch (error) {
      console.error("AI Analysis Error:", error);
      setAiAdvice("Sorry, I encountered an error while analyzing your portfolio. Please check your connection.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const fetchExpertAdvice = async (stock: Stock) => {
    setSelectedStock(stock);
    setExpertAdvice(null);
    setIsExpertLoading(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Act as a financial expert who explains stock information in simple terms.
        Summarize the following stock for a beginner:
        Stock: ${stock.name} (${stock.symbol})
        Sector: ${stock.sector}
        Current Price: ${formatCurrency(stock.currentPrice)}
        Change: ${stock.changePercent}%

        Include exactly these parts in under 120 words:
        1. What the company does (1 line)
        2. Performance trend (simple)
        3. Simple financial highlight
        4. Risk level (low/medium/high)
        5. One-sentence advice
        6. CONFIDENCE_SCORE: [A number between 60 and 95 representing estimated profit potential percentage based on current market sentiment and sector strength]

        Keep it jargon-free and very short.`,
      });

      const text = response.text || "I'm having trouble analyzing this stock right now.";
      setExpertAdvice(text);
    } catch (error) {
      console.error("Expert Advice Error:", error);
      setExpertAdvice("Failed to load expert insights. Please try again.");
    } finally {
      setIsExpertLoading(false);
    }
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <RefreshCw className="animate-spin text-indigo-600" size={40} />
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} font-sans p-4 md:p-8 ${user ? 'pt-28' : ''} transition-colors duration-300`}>
      {/* Live Market Ticker */}
      {user && (
        <div className={`fixed top-0 left-0 right-0 h-8 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-orange-50 border-orange-100 shadow-sm'} z-[110] flex items-center overflow-hidden border-b transition-colors duration-300`}>
          <div className="flex animate-marquee whitespace-nowrap py-1">
            {[...MARKET_TICKER, ...MARKET_TICKER, ...MARKET_TICKER, ...MARKET_TICKER].map((stock, i) => (
              <div key={`${stock.symbol}-${i}`} className={`flex items-center gap-3 px-6 border-r ${isDarkMode ? 'border-slate-800' : 'border-orange-200'} group/ticker relative cursor-help`}>
                <span className={`text-[10px] font-black ${isDarkMode ? 'text-slate-400' : 'text-orange-900/60'} tracking-tighter uppercase`}>{stock.symbol}</span>
                <span className={`text-[11px] font-bold tracking-widest ${isDarkMode ? 'text-slate-200' : 'text-slate-900'}`}>{formatCurrency(stock.price)}</span>
                <span className={`text-[10px] font-black flex items-center ${stock.change >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {stock.change >= 0 ? <TrendingUp size={10} className="mr-0.5" /> : <TrendingDown size={10} className="mr-0.5" />}
                  {Math.abs(stock.change).toFixed(2)}%
                </span>
                
                {/* Tooltip for extra details */}
                <div className={`absolute top-8 left-0 hidden group-hover/ticker:block ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-orange-100'} shadow-2xl rounded-xl p-4 border z-[120] min-w-[180px] pointer-events-none transition-colors duration-300`}>
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-400 mb-2">{stock.symbol} Statistics</div>
                  <div className="grid grid-cols-2 gap-4">
                     <div>
                        <p className="text-[9px] font-bold text-slate-400 uppercase">MCap</p>
                        <p className="text-sm font-bold text-slate-900">{stock.mcap}</p>
                     </div>
                     <div>
                        <p className="text-[9px] font-bold text-slate-400 uppercase">Change</p>
                        <p className={`text-sm font-bold ${stock.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{stock.change}%</p>
                     </div>
                     <div className="col-span-2 pt-2 border-t border-slate-50">
                        <div className="flex justify-between items-center bg-slate-50 p-2 rounded-lg">
                          <div className="text-center">
                            <p className="text-[8px] font-bold text-slate-400 uppercase">52W Low</p>
                          <p className="text-[10px] font-bold text-rose-600">{formatCurrency(stock.low52)}</p>
                        </div>
                        <div className="w-8 h-[2px] bg-slate-200 rounded-full mx-2"></div>
                        <div className="text-center">
                          <p className="text-[8px] font-bold text-slate-400 uppercase">52W High</p>
                          <p className="text-[10px] font-bold text-emerald-600">{formatCurrency(stock.high52)}</p>
                        </div>
                        </div>
                     </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <AnimatePresence mode="wait">
        {!user ? (
          <motion.div
            key="login"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-50 p-6"
          >
            <div className="w-full max-w-md bg-white rounded-[40px] p-10 shadow-2xl shadow-indigo-100 border border-slate-100">
              <div className="flex flex-col items-center mb-10">
                <div className="w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-indigo-100 mb-6">
                  <BrainCircuit className="text-white" size={40} />
                </div>
                <h1 className="text-3xl font-bold tracking-tight mb-2">BharatWealth <span className="text-indigo-600">AI</span></h1>
                <p className="text-slate-400 text-sm font-medium uppercase tracking-[0.2em]">Institutional Wealth Management</p>
              </div>

              <div className="flex bg-slate-50 p-1 rounded-2xl mb-8">
                <button 
                  onClick={() => setAuthMode('login')}
                  className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all ${authMode === 'login' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}
                >
                  LOGIN
                </button>
                <button 
                  onClick={() => setAuthMode('register')}
                  className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all ${authMode === 'register' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}
                >
                  REGISTER
                </button>
              </div>

              <form onSubmit={handleAuth} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={loginForm.email}
                    onChange={(e) => setLoginForm(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="name@company.com"
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-4 px-6 focus:ring-2 focus:ring-indigo-500 outline-none font-medium transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">Password</label>
                  <input
                    type="password"
                    required
                    value={loginForm.password}
                    onChange={(e) => setLoginForm(prev => ({ ...prev, password: e.target.value }))}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-4 px-6 focus:ring-2 focus:ring-indigo-500 outline-none font-medium transition-all"
                  />
                </div>

                {authMode === 'register' && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">Confirm Password</label>
                    <input
                      type="password"
                      required
                      value={loginForm.confirmPassword}
                      onChange={(e) => setLoginForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                      placeholder="••••••••"
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-4 px-6 focus:ring-2 focus:ring-indigo-500 outline-none font-medium transition-all"
                    />
                  </div>
                )}

                {error && (
                  <div className="bg-rose-50 text-rose-600 text-[10px] font-bold p-3 rounded-xl border border-rose-100">
                    {error}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    disabled={isLoggingIn}
                    type="submit"
                    className="w-full py-5 bg-indigo-600 text-white rounded-[24px] font-bold shadow-xl shadow-indigo-100 hover:bg-indigo-700 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isLoggingIn ? (
                      <>
                        <RefreshCw className="animate-spin" size={20} />
                        {authMode === 'login' ? 'Signing in...' : 'Creating Account...'}
                      </>
                    ) : (
                      <>
                        {authMode === 'login' ? 'Launch Terminal' : 'Join the Network'}
                        <ChevronRight size={18} />
                      </>
                    )}
                  </button>
                </div>
              </form>

              <div className="mt-10 pt-10 border-t border-slate-50 flex flex-col items-center gap-4">
                <p className="text-xs text-slate-400 font-medium">Trusted by 10,000+ HNIs across Bharat</p>
                <div className="flex gap-4 opacity-40">
                   <div className="text-[10px] font-bold uppercase tracking-widest">SEBI REGISTERED</div>
                   <div className="text-[10px] font-bold uppercase tracking-widest">ISO 27001</div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-7xl mx-auto"
          >
            {/* Header */}
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-16 relative">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-100">
            <BrainCircuit className="text-white" size={28} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">BharatWealth <span className="text-indigo-600">AI</span></h1>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-[0.2em]">NSE/BSE Portfolio Advisor</p>
          </div>
        </div>
        
        <div className={`flex items-center gap-3 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} p-1.5 rounded-2xl border shadow-sm transition-all duration-300 ${isScrolled ? 'fixed top-12 left-1/2 -translate-x-1/2 z-[105] shadow-2xl scale-110 !border-indigo-500/30' : 'relative'}`}>
          <button 
            onClick={() => setIsLive(!isLive)}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all ${isLive ? 'bg-rose-50 text-rose-600 animate-pulse' : (isDarkMode ? 'bg-slate-800 text-slate-500' : 'bg-slate-50 text-slate-400')}`}
          >
            <div className={`w-2 h-2 rounded-full ${isLive ? 'bg-rose-500' : (isDarkMode ? 'bg-slate-600' : 'bg-slate-300')}`}></div>
            {isLive ? 'NSE LIVE' : 'NSE CLOSED'}
          </button>
          <div className={`w-px h-6 ${isDarkMode ? 'bg-slate-800' : 'bg-slate-200'} mx-1`}></div>
          <button 
            onClick={() => setActiveTab('dashboard')}
            className={`p-2.5 rounded-xl transition-all ${activeTab === 'dashboard' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
          >
            <LayoutDashboard size={20} />
          </button>
          <button 
            onClick={() => setActiveTab('portfolio')}
            className={`p-2.5 rounded-xl transition-all ${activeTab === 'portfolio' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
          >
            <Briefcase size={20} />
          </button>
          <button 
            onClick={() => setActiveTab('history')}
            className={`p-2.5 rounded-xl transition-all ${activeTab === 'history' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
          >
            <History size={20} />
          </button>
          <div className={`w-px h-6 ${isDarkMode ? 'bg-slate-800' : 'bg-slate-200'} mx-1`}></div>
          <button 
            onClick={() => setActiveTab('search')}
            className={`p-2.5 rounded-xl transition-all ${activeTab === 'search' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
          >
            <Search size={20} />
          </button>
          <button 
            onClick={() => setActiveTab('notifications')}
            className={`p-2.5 rounded-xl transition-all ${activeTab === 'notifications' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
          >
            <Bell size={20} />
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`p-2.5 rounded-xl transition-all ${activeTab === 'settings' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
          >
            <Settings size={20} />
          </button>
          <div className={`w-px h-6 ${isDarkMode ? 'bg-slate-800' : 'bg-slate-200'} mx-1`}></div>
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={`p-2.5 rounded-xl transition-all ${isDarkMode ? 'text-amber-400 hover:bg-amber-400/10' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
            title={isDarkMode ? "Light Mode" : "Dark Mode"}
          >
            {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button 
            onClick={handleLogout}
            className={`w-10 h-10 rounded-full ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'} flex items-center justify-center text-xs font-bold ml-2 border hover:bg-rose-50 hover:text-rose-600 hover:border-rose-100 transition-all group relative`}
            title="Logout"
          >
            <LogOut size={16} />
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] py-1 px-2 rounded opacity-0 group-hover:opacity-100 Transition-opacity pointer-events-none whitespace-nowrap">
              Log out
            </div>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <AnimatePresence mode="wait">
        {activeTab === 'dashboard' && (
          <motion.div 
            key="dashboard"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 auto-rows-[minmax(180px,auto)]"
          >
            {/* Summary Card */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`md:col-span-8 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} rounded-[32px] p-8 shadow-sm flex flex-col md:flex-row justify-between items-center gap-8 transition-colors duration-300`}
            >
              <div className="flex-1 space-y-2">
                <h2 className="text-slate-400 text-sm font-semibold uppercase tracking-widest">Total Portfolio Value</h2>
                <div className={`text-5xl font-bold tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  {formatCurrency(summary.totalValue)}
                </div>
                <div className={`flex items-center gap-2 font-semibold ${summary.totalChange >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {summary.totalChange >= 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                  <span>{summary.totalChange >= 0 ? '+' : '-'}{formatCurrency(Math.abs(summary.totalChange))}</span>
                  <span className="text-sm opacity-60">({summary.totalChangePercent.toFixed(2)}%)</span>
                </div>
              </div>
              
              <div className="h-full w-full md:w-64 max-h-[160px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={Array.from({ length: 10 }, (_, i) => ({ val: summary.totalValue * (0.95 + Math.random() * 0.1) }))}>
                    <defs>
                      <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="val" stroke="#4f46e5" fillOpacity={1} fill="url(#colorVal)" strokeWidth={3} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </motion.div>

            {/* AI Agent Card */}
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="md:col-span-4 md:row-span-3 bg-indigo-600 rounded-[32px] p-8 text-white shadow-xl shadow-indigo-100 flex flex-col items-center text-center relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4">
                <div className="text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                  Advisory Desk
                </div>
              </div>
              
              <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mb-6 mt-4">
                <BrainCircuit size={32} />
              </div>
              
              <h3 className="text-xl font-bold mb-2">Bharat AI Advisor</h3>
              <p className="text-indigo-100/70 text-sm mb-6 max-w-[240px]">
                Institutional grade AI agent specialized in NSE/BSE rebalancing strategies.
              </p>

              <div className="w-full bg-white/10 rounded-2xl p-4 text-left min-h-[200px] max-h-[400px] overflow-y-auto mb-6 backdrop-blur-sm border border-white/5 scrollbar-hide">
                {isAiLoading ? (
                  <div className="flex flex-col items-center justify-center h-full gap-3 py-10">
                    <RefreshCw className="animate-spin text-white/50" size={24} />
                    <p className="text-xs font-bold text-white/40 uppercase tracking-widest">Scanning Market Depth...</p>
                  </div>
                ) : aiAdvice ? (
                  <div className="prose prose-sm prose-invert max-w-none">
                    <div className="text-xs text-indigo-200/90 whitespace-pre-wrap leading-relaxed">
                      {aiAdvice}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center py-10 opacity-40">
                    <Wallet size={32} className="mb-2" />
                    <p className="text-xs">Tap analyze for SEBI-context insights</p>
                  </div>
                )}
              </div>

              <button 
                onClick={fetchAiAdvice}
                disabled={isAiLoading}
                className="w-full py-4 bg-white text-indigo-600 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-50 transition-colors shadow-lg active:scale-95 disabled:opacity-50"
              >
                {isAiLoading ? "Analyzing..." : "Review Portfolio"}
                {!isAiLoading && <ChevronRight size={18} />}
              </button>
            </motion.div>

            {/* AI Asset Management Agent */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`md:col-span-12 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} rounded-[32px] p-8 border shadow-sm transition-colors duration-300 relative overflow-hidden group`}
            >
              <div className="absolute top-0 right-0 p-8 opacity-5">
                <BrainCircuit size={120} />
              </div>
              
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8 mb-8 relative z-10">
                <div>
                  <div className="flex items-center gap-2 text-indigo-600 mb-2">
                    <BrainCircuit size={20} />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] italic">Proprietary AI Agent</span>
                  </div>
                  <h3 className="text-2xl font-bold">BharatWealth AI Asset Manager</h3>
                  <p className="text-slate-500 text-sm mt-1 max-w-md">Propels your portfolio into volatility-adjusted growth using modern rebalancing algorithms.</p>
                </div>
                
                <div className={`p-1.5 rounded-2xl ${isDarkMode ? 'bg-slate-800' : 'bg-slate-50'} flex items-center gap-1 shrink-0`}>
                  {(['Conservative', 'Moderate', 'Aggressive'] as RiskProfile[]).map((profile) => (
                    <button
                      key={profile}
                      onClick={() => setRiskProfile(profile)}
                      className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${
                        riskProfile === profile 
                          ? 'bg-white text-indigo-600 shadow-sm' 
                          : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      {profile}
                    </button>
                  ))}
                </div>
              </div>

              {!rebalanceAdvice ? (
                <div className="flex flex-col items-center justify-center py-12 border border-dashed border-slate-200 rounded-[24px] relative z-10">
                  <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4 text-indigo-600">
                    <Shield size={32} />
                  </div>
                  <p className="text-slate-400 text-sm mb-6 text-center max-w-xs leading-relaxed">AI is ready to analyze your portfolio based on your <strong className="text-slate-600 underline decoration-indigo-200">{riskProfile}</strong> risk profile and current Bharat market trends.</p>
                  <button 
                    onClick={getAIRebalancingAdvice}
                    disabled={isRebalancing}
                    className="px-8 py-3 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center gap-2"
                  >
                    {isRebalancing ? <RefreshCw className="animate-spin" size={18} /> : <RefreshCw size={18} />}
                    {isRebalancing ? 'Running Analysis...' : 'Get Rebalancing Insights'}
                  </button>
                </div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6 relative z-10"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {rebalanceAdvice.map((rec, i) => (
                      <div key={i} className={`p-5 rounded-2xl border ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-100'} transition-all hover:border-indigo-200 group/item`}>
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <div className="font-black text-[10px] uppercase tracking-widest text-slate-400">{rec.symbol}</div>
                            <div className={`flex items-center gap-1 font-bold text-sm ${
                              rec.action === 'BUY' ? 'text-emerald-500' : 
                              rec.action === 'SELL' ? 'text-rose-500' : 'text-slate-500'
                            }`}>
                              {rec.action} {rec.units} Units
                            </div>
                          </div>
                          {rec.action !== 'HOLD' && (
                            <div className={`p-2 rounded-lg ${rec.action === 'BUY' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                              {rec.action === 'BUY' ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                            </div>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 leading-relaxed italic opacity-80 min-h-[30px]">"{rec.reason}"</p>
                      </div>
                    ))}
                  </div>
                  
                  <div className="flex flex-col sm:flex-row items-center justify-between pt-6 border-t border-slate-100 mt-6 gap-4">
                    <button 
                      onClick={() => setRebalanceAdvice(null)}
                      className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-all"
                    >
                      Dismiss Recommendations
                    </button>
                    <button 
                      onClick={applyRebalancing}
                      className="w-full sm:w-auto px-8 py-4 bg-slate-900 text-white rounded-2xl font-bold shadow-xl shadow-slate-900/10 hover:bg-slate-800 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
                    >
                      <Check size={18} /> Apply AI Rebalancing
                    </button>
                  </div>
                </motion.div>
              )}
            </motion.div>

            {/* Allocation Chart */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`md:col-span-4 md:row-span-2 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-slate-950/20' : 'bg-white border-slate-200 shadow-sm'} rounded-[32px] p-8 border transition-colors duration-300`}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className={`font-bold text-lg flex items-center gap-2 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  <PieChartIcon size={20} className="text-indigo-600" /> Sector Split
                </h3>
              </div>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={allocationData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {allocationData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                      formatter={(value: any) => [formatCurrency(value), 'Value']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4">
                {allocationData.map((s, idx) => (
                  <div key={s.name} className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                    <span className="text-xs font-bold text-slate-500 truncate max-w-[80px]">{s.name}</span>
                    <span className="text-[10px] text-slate-400 ml-auto">{((s.value / summary.totalValue) * 100).toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Portfolio Table */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="md:col-span-8 md:row-span-2 bg-white border border-slate-200 rounded-[32px] p-8 shadow-sm overflow-hidden flex flex-col"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="font-bold text-xl">Demat Holdings</h3>
                <button 
                  onClick={() => setShowAddStock(true)}
                  className="p-2 bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-colors"
                >
                  <Plus size={20} />
                </button>
              </div>
              
              <div className="flex-1 overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-slate-400 text-xs font-bold uppercase tracking-widest border-b border-slate-100 pb-4">
                      <th className="font-bold pb-4">Ticker</th>
                      <th className="font-bold pb-4">LTP</th>
                      <th className="font-bold pb-4">Exposure</th>
                      <th className="font-bold pb-4 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {portfolio.sort((a, b) => (b.shares * b.currentPrice) - (a.shares * a.currentPrice)).slice(0, 4).map((stock) => {
                      const value = stock.shares * stock.currentPrice;
                      const weight = (value / summary.totalValue) * 100;
                      return (
                        <tr 
                          key={stock.symbol} 
                          onClick={() => fetchExpertAdvice(stock)}
                          className="group hover:bg-slate-50/50 transition-colors cursor-pointer"
                        >
                          <td className="py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center font-bold text-emerald-600 text-[10px]">
                                {stock.symbol.substring(0, 2)}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 leading-none">{stock.symbol}</div>
                                <div className="text-[10px] text-slate-400 mt-1">{stock.sector}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-4">
                            <div className="font-semibold text-slate-900">{formatCurrency(stock.currentPrice)}</div>
                            <div className={`text-[10px] font-bold flex items-center ${stock.changePercent >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                              {stock.changePercent >= 0 ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                              {Math.abs(stock.changePercent)}%
                            </div>
                          </td>
                          <td className="py-4">
                            <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${weight}%` }}></div>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1 font-medium">{weight.toFixed(1)}% concentration</div>
                          </td>
                          <td className="py-4 text-right">
                            <div className={`font-bold ${value >= (stock.shares * stock.avgCost) ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {formatCurrency(value)}
                            </div>
                            <div className="text-[10px] text-slate-400">{stock.shares} units</div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </motion.div>

            {/* Small Widgets */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="md:col-span-4 bg-emerald-500 rounded-[32px] p-6 text-white flex flex-col justify-between shadow-lg shadow-emerald-100"
            >
              <div className="flex justify-between items-start">
                <div className="p-2 bg-white/20 rounded-lg"><TrendingUp size={20} /></div>
                <div className="text-[10px] font-bold uppercase tracking-widest bg-white/20 px-2 py-1 rounded-full">Intraday Profitable</div>
              </div>
              <div>
                <div className="text-3xl font-bold mb-1">{summary.dailyGains >= 0 ? '+' : ''}{formatCurrency(summary.dailyGains)}</div>
                <p className="text-xs text-emerald-50 opacity-80 uppercase tracking-widest font-bold">Today's P&L</p>
              </div>
            </motion.div>
          </motion.div>
        )}

        {activeTab === 'portfolio' && (
          <motion.div 
            key="portfolio"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-7xl mx-auto space-y-6"
          >
            <div className="bg-white border border-slate-200 rounded-[32px] p-8 shadow-sm">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-3xl font-bold">My Portfolio</h2>
                    {isBrokerConnected && (
                      <div className="flex items-center gap-1 bg-emerald-50 text-emerald-600 px-2 py-1 rounded-lg text-[10px] font-bold border border-emerald-100">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                        BROKER LINKED
                      </div>
                    )}
                  </div>
                  <p className="text-slate-500">Comprehensive list of your demat holdings.</p>
                </div>
                <div className="flex gap-4">
                  {isBrokerConnected && (
                    <button 
                      onClick={handleSyncBroker}
                      disabled={isSyncing}
                      className="px-6 py-4 bg-emerald-50 text-emerald-600 rounded-2xl font-bold flex items-center gap-2 hover:bg-emerald-100 transition-all active:scale-95 disabled:opacity-50"
                    >
                      <RefreshCw size={20} className={isSyncing ? 'animate-spin' : ''} />
                      {isSyncing ? 'Syncing...' : 'Sync now'}
                    </button>
                  )}
                  <button 
                    onClick={() => setShowAddStock(true)}
                    className="px-6 py-4 bg-slate-900 text-white rounded-2xl font-bold flex items-center gap-2 hover:bg-slate-800 transition-all shadow-lg active:scale-95"
                  >
                    <Plus size={20} /> Add Investment
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-slate-400 text-xs font-bold uppercase tracking-[0.2em] border-b border-slate-100 pb-4">
                      <th className="pb-4 px-4 font-bold">Instrument</th>
                      <th className="pb-4 px-4 font-bold">Qty</th>
                      <th className="pb-4 px-4 font-bold">Avg. Cost</th>
                      <th className="pb-4 px-4 font-bold">LTP</th>
                      <th className="pb-4 px-4 font-bold">Current Value</th>
                      <th className="pb-4 px-4 font-bold text-right">P&L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {portfolio.map((stock) => {
                      const value = stock.shares * stock.currentPrice;
                      const cost = stock.shares * stock.avgCost;
                      const pnl = value - cost;
                      const pnlPercent = (pnl / cost) * 100;
                      return (
                        <tr 
                          key={stock.symbol} 
                          onClick={() => fetchExpertAdvice(stock)}
                          className="hover:bg-slate-50/50 transition-colors group cursor-pointer"
                        >
                          <td className="py-5 px-4">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center font-bold text-indigo-600">
                                {stock.symbol.substring(0, 2)}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900">{stock.symbol}</div>
                                <div className="text-xs text-slate-400">{stock.name}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-5 px-4">
                            <div className="font-semibold text-slate-900">{stock.shares}</div>
                          </td>
                          <td className="py-5 px-4 font-medium text-slate-600">{formatCurrency(stock.avgCost)}</td>
                          <td className="py-5 px-4">
                            <div className="font-bold text-slate-900">{formatCurrency(stock.currentPrice)}</div>
                            <div className={`text-[10px] font-bold ${stock.changePercent >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                              {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent}%
                            </div>
                          </td>
                          <td className="py-5 px-4 font-bold text-slate-900">{formatCurrency(value)}</td>
                          <td className="py-5 px-4 text-right">
                            <div className={`font-bold ${pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {pnl >= 0 ? '+' : '-'}{formatCurrency(Math.abs(pnl))}
                            </div>
                            <div className={`text-xs font-medium ${pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                              {pnlPercent.toFixed(2)}%
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'history' && (
          <motion.div 
            key="history"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-7xl mx-auto"
          >
            <div className="bg-white border border-slate-200 rounded-[32px] p-8 shadow-sm">
              <h2 className="text-3xl font-bold mb-6">Transaction History</h2>
              <div className="space-y-4">
                {history.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs ${tx.type === 'BUY' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                        {tx.type}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">{tx.symbol}</div>
                        <div className="text-xs text-slate-400">{tx.date}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-900">{tx.units} Units</div>
                      <div className="text-xs text-slate-400">@ {formatCurrency(tx.price)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'settings' && (
          <motion.div 
            key="settings"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-3xl mx-auto"
          >
            <div className="bg-white border border-slate-200 rounded-[32px] p-8 shadow-sm space-y-10">
              <h2 className="text-3xl font-bold">Preferences</h2>
              
              <div className="space-y-6">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 block">Base Currency</label>
                  <div className="flex gap-4">
                    {['INR', 'USD'].map((curr) => (
                      <button 
                        key={curr}
                        onClick={() => setCurrency(curr as any)}
                        className={`flex-1 py-4 border-2 rounded-2xl font-bold transition-all ${currency === curr ? 'border-indigo-600 bg-indigo-50 text-indigo-600' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}
                      >
                        {curr}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-6 bg-slate-50 rounded-[28px] space-y-4">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Broker Integrations</h3>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center font-bold text-emerald-600 text-[10px]">GW</div>
                      <div>
                        <div className="font-bold text-slate-900">Groww</div>
                        <div className="text-xs text-slate-500">
                          {isLinking ? 'Authenticating...' : isBrokerConnected ? 'Connected' : 'Disconnected'}
                        </div>
                      </div>
                    </div>
                    <button 
                      disabled={isLinking}
                      onClick={async () => {
                        if (isBrokerConnected) {
                          setIsBrokerConnected(false);
                        } else {
                          setIsLinking(true);
                          await new Promise(r => setTimeout(r, 1500));
                          setIsLinking(false);
                          setIsBrokerConnected(true);
                        }
                      }}
                      className={`w-10 h-5 rounded-full relative p-1 transition-all ${isBrokerConnected ? 'bg-emerald-500' : 'bg-slate-200'} ${isLinking ? 'opacity-50 cursor-wait' : ''}`}
                    >
                      <div className={`w-3 h-3 bg-white rounded-full shadow-sm transition-all ${isBrokerConnected ? 'ml-auto' : ''} ${isLinking ? 'animate-pulse' : ''}`}></div>
                    </button>
                  </div>
                  <div className="h-px bg-slate-200"></div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center font-bold text-indigo-600 text-[10px]">ZD</div>
                      <div>
                        <div className="font-bold text-slate-900">Zerodha Kite</div>
                        <div className="text-xs text-slate-500">Kite Connect Required</div>
                      </div>
                    </div>
                    <button 
                      onClick={() => alert("Please configure Kite API keys in the Secrets panel to enable real data sync.")}
                      className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors"
                    >
                      CONNECT
                    </button>
                  </div>
                </div>

                <div className="p-6 bg-slate-50 rounded-[28px] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900">AI Weekly Rebalancing</div>
                      <div className="text-xs text-slate-500">Auto-suggest rebalancing every Monday</div>
                    </div>
                    <div className="w-12 h-6 bg-indigo-600 rounded-full relative p-1 cursor-pointer">
                      <div className="w-4 h-4 bg-white rounded-full ml-auto shadow-sm"></div>
                    </div>
                  </div>
                  <div className="h-px bg-slate-200"></div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900">Push Notifications</div>
                      <div className="text-xs text-slate-500">Get alerts for major market moves</div>
                    </div>
                    <div className="w-12 h-6 bg-slate-200 rounded-full cursor-pointer relative p-1">
                      <div className="w-4 h-4 bg-white rounded-full shadow-sm"></div>
                    </div>
                  </div>
                </div>

                <div className="p-8 bg-indigo-50/50 rounded-[32px] border border-indigo-100/50 border-dashed">
                  <div className="flex flex-col items-center text-center">
                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm mb-4">
                      <Download className="text-indigo-600" size={24} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mb-2">Export Your Data</h3>
                    <p className="text-xs text-slate-500 mb-6 max-w-[240px]">Download your portfolio assets and transaction history in CSV format for tax or offline analysis.</p>
                    <div className="flex gap-3 w-full">
                      <button 
                        onClick={() => exportToCSV(portfolio, 'BharatWealth_Portfolio')}
                        className="flex-1 py-3 px-4 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-900 hover:bg-slate-50 transition-all shadow-sm"
                      >
                        Portfolio CSV
                      </button>
                      <button 
                        onClick={() => exportToCSV(history, 'BharatWealth_Transactions')}
                        className="flex-1 py-3 px-4 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10"
                      >
                        History CSV
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'search' && (
          <motion.div 
            key="search"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-3xl mx-auto"
          >
            <div className="bg-white border border-slate-200 rounded-[40px] p-10 shadow-sm">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-indigo-100 shadow-xl">
                  <BrainCircuit className="text-white" size={28} />
                </div>
                <div>
                  <h2 className="text-3xl font-bold">Bharat AI Search</h2>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Institutional Grade Financial Intelligence</p>
                </div>
              </div>

              <div className="relative mb-10">
                <input 
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAiSearch()}
                  placeholder="Ask about gold, stocks, or market timing..."
                  className="w-full bg-slate-50 border border-slate-100 rounded-[28px] py-6 px-8 pl-16 focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-lg placeholder:text-slate-300 shadow-inner"
                />
                <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300" size={24} />
                <button 
                  onClick={handleAiSearch}
                  disabled={isSearching || !searchQuery.trim()}
                  className="absolute right-4 top-1/2 -translate-y-1/2 bg-slate-900 text-white px-6 py-3 rounded-2xl font-bold text-xs hover:bg-slate-800 transition-all active:scale-95 disabled:opacity-50"
                >
                  {isSearching ? 'Analyzing...' : 'Search'}
                </button>
              </div>

              <AnimatePresence mode="wait">
                {isSearching ? (
                  <motion.div 
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center justify-center py-20 gap-4"
                  >
                    <RefreshCw className="animate-spin text-indigo-600" size={32} />
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Scanning Market History & Trends...</p>
                  </motion.div>
                ) : aiSearchResponse ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.98 }} 
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-slate-50 rounded-[32px] p-8 border border-slate-100 relative overflow-hidden"
                  >
                    <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center">
                        <BrainCircuit size={14} className="text-white" />
                      </div>
                      <span className="text-[10px] font-black uppercase text-indigo-600 tracking-widest">Advisor Verdict</span>
                    </div>
                    <div className="text-slate-700 font-medium leading-relaxed">
                      {aiSearchResponse}
                    </div>
                  </motion.div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      "Is it the right time to invest in gold?",
                      "Should I buy HDFC bank today?",
                      "Growth outlook for IT sector",
                      "Best dividend stocks in India"
                    ].map((suggestion) => (
                      <button 
                        key={suggestion}
                        onClick={() => {
                          setSearchQuery(suggestion);
                        }}
                        className="p-6 text-left border border-slate-100 rounded-[28px] hover:border-indigo-100 hover:bg-indigo-50/30 transition-all group"
                      >
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 group-hover:text-indigo-400">Example Query</p>
                        <p className="font-bold text-slate-900">{suggestion}</p>
                      </button>
                    ))}
                  </div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {activeTab === 'notifications' && (
          <motion.div 
            key="notifications"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-7xl mx-auto"
          >
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
              <div>
                <h2 className="text-3xl font-bold">Market Intelligence</h2>
                <p className="text-slate-500">Latest news and volatility alerts from across Bharat and beyond.</p>
              </div>
              <div className={`px-4 py-2 rounded-2xl flex items-center gap-2 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border shadow-sm`}>
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Live Feed</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {MARKET_NEWS.map((news) => (
                <motion.div 
                  key={news.id}
                  whileHover={{ y: -5 }}
                  className={`${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} rounded-[32px] p-8 border shadow-sm flex flex-col gap-6 group transition-all cursor-pointer`}
                >
                  <div className="flex justify-between items-start">
                    <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                      news.impact === 'High' ? 'bg-rose-50 text-rose-600' : 
                      news.impact === 'Medium' ? 'bg-amber-50 text-amber-600' : 
                      'bg-emerald-50 text-emerald-600'
                    }`}>
                      {news.impact} Impact
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">{news.date}</span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                       <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                          <Newspaper size={16} />
                       </div>
                       <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.2em]">{news.category}</span>
                    </div>
                    <h3 className={`text-xl font-bold leading-tight group-hover:text-indigo-600 transition-colors ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                      {news.title}
                    </h3>
                    <p className="text-sm text-slate-500 leading-relaxed font-medium">
                      {news.summary}
                    </p>
                  </div>

                  <div className="mt-auto pt-6 border-t border-slate-50 flex items-center justify-between">
                    <button className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 flex items-center gap-2 transition-all">
                      Analysis Report <ChevronRight size={14} />
                    </button>
                    <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                      <ArrowUpRight size={16} />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )}
</AnimatePresence>

      {/* Add Stock Modal */}
      <AnimatePresence>
        {showAddStock && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setShowAddStock(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[32px] p-8 shadow-2xl overflow-hidden"
            >
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-2xl font-bold">Add Investment</h3>
                <button 
                  onClick={() => setShowAddStock(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAddStock} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Ticker Symbol</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. RELIANCE"
                      value={newStock.symbol}
                      onChange={e => setNewStock(prev => ({ ...prev, symbol: e.target.value.toUpperCase() }))}
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-3 px-4 focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Quantity</label>
                    <input 
                      type="number" 
                      required
                      min="1"
                      placeholder="0"
                      value={newStock.shares || ''}
                      onChange={e => setNewStock(prev => ({ ...prev, shares: Number(e.target.value) }))}
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-3 px-4 focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Asset Name</label>
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. Reliance Industries Ltd."
                    value={newStock.name}
                    onChange={e => setNewStock(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-3 px-4 focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Avg. Purchase Price ({currency})</label>
                    <input 
                      type="number" 
                      required
                      min="0.01"
                      step="0.01"
                      placeholder="0.00"
                      value={newStock.avgCost || ''}
                      onChange={e => setNewStock(prev => ({ ...prev, avgCost: Number(e.target.value) }))}
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-3 px-4 focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Sector</label>
                    <select 
                      value={newStock.sector}
                      onChange={e => setNewStock(prev => ({ ...prev, sector: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-3.5 px-4 focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                    >
                      {['Technology', 'Finance', 'Energy & Retail', 'Consumer Cyclical', 'FMCG', 'Healthcare'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <button type="submit" className="w-full py-5 bg-indigo-600 text-white rounded-[24px] font-bold shadow-xl shadow-indigo-100 hover:bg-indigo-700 active:scale-[0.98] transition-all">
                  Confirm Investment
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Expert Advice Modal */}
      <AnimatePresence>
        {selectedStock && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setSelectedStock(null)}
              className="absolute inset-0 bg-slate-950/20 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 10 }}
              className="relative w-full max-w-md bg-white rounded-[40px] shadow-2xl overflow-hidden border border-slate-100"
            >
              <div className="p-8 pb-4">
                <div className="flex justify-between items-start mb-8">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center shadow-lg shadow-slate-900/10">
                      <BrainCircuit size={24} className="text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold tracking-tight text-slate-900">{selectedStock.name}</h3>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{selectedStock.symbol} • Insight</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setSelectedStock(null)}
                    className="p-2 hover:bg-slate-50 rounded-full transition-all text-slate-300 hover:text-slate-900"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="flex items-center justify-between bg-slate-50/50 p-6 rounded-[32px] mb-8">
                  <div className="space-y-4">
                    <div>
                      <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">LTP</p>
                      <p className="text-lg font-bold text-slate-900">{formatCurrency(selectedStock.currentPrice)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Growth</p>
                      <p className={`text-sm font-bold ${selectedStock.changePercent >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {selectedStock.changePercent >= 0 ? '+' : ''}{selectedStock.changePercent}%
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className="relative w-24 h-24 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90">
                        <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-100" />
                        <motion.circle 
                          cx="48" cy="48" r="40" 
                          stroke="currentColor" 
                          strokeWidth="8" 
                          fill="transparent" 
                          strokeDasharray={251.2}
                          initial={{ strokeDashoffset: 251.2 }}
                          animate={{ strokeDashoffset: 251.2 - (251.2 * (parseInt(expertAdvice?.match(/CONFIDENCE_SCORE:\s*(\d+)/)?.[1] || '75') / 100)) }}
                          transition={{ duration: 1.5, ease: "easeOut" }}
                          strokeLinecap="round"
                          className="text-indigo-600"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-xl font-black text-slate-900">
                          {isExpertLoading ? '--' : (expertAdvice?.match(/CONFIDENCE_SCORE:\s*(\d+)/)?.[1] || '75')}%
                        </span>
                        <span className="text-[8px] font-black uppercase text-slate-400">Profit Chance</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="min-h-[120px] mb-8">
                  {isExpertLoading ? (
                    <div className="space-y-3 animate-pulse">
                      <div className="h-3 bg-slate-50 rounded-full w-full"></div>
                      <div className="h-3 bg-slate-50 rounded-full w-5/6"></div>
                      <div className="h-3 bg-slate-50 rounded-full w-4/6"></div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600 leading-relaxed font-medium">
                      {(expertAdvice?.replace(/CONFIDENCE_SCORE:\s*\d+/, '') || '').trim()}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4 pb-4">
                   <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></div>
                      <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">AI Financial Expert</span>
                   </div>
                   <button 
                    onClick={() => setSelectedStock(null)}
                    className="px-8 py-3 bg-slate-900 text-white rounded-2xl text-xs font-bold hover:bg-slate-800 transition-all active:scale-95 shadow-xl shadow-slate-900/10"
                   >
                     Done
                   </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
