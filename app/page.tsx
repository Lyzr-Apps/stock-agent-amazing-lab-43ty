'use client'

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { listSchedules, getScheduleLogs, pauseSchedule, resumeSchedule, cronToHuman, triggerScheduleNow } from '@/lib/scheduler'
import parseLLMJson from '@/lib/jsonParser'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const COORDINATOR_AGENT_ID = '69986d54ce3cbf4cb938699f'
const EMAIL_AGENT_ID = '69986d7a92ed7d63ef102c0a'
const SCHEDULE_ID = '69986d6a399dfadeac37cdb8'

const DEFAULT_WATCHLIST = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'JPM', 'V', 'JNJ']

const SAMPLE_REPORT: StockAnalysisReport = {
  report_title: 'StockPulse Morning Briefing',
  report_date: '2026-02-20',
  executive_summary: 'Markets opened higher on robust tech earnings and improved consumer sentiment data. The S&P 500 gained 0.8%, led by semiconductor stocks following positive NVDA guidance. Bond yields eased slightly, supporting growth equities. Watch for Fed minutes release at 2:00 PM ET which could introduce volatility.',
  market_overview: {
    sp500_performance: '+0.82% to 6,145.30',
    nasdaq_performance: '+1.24% to 20,312.50',
    dow_performance: '+0.45% to 44,890.15',
    overall_sentiment: 'Bullish',
    key_themes: 'AI infrastructure spending acceleration, consumer resilience, rate cut expectations for Q2, semiconductor supply chain improvements'
  },
  stock_analyses: [
    {
      ticker: 'AAPL',
      company_name: 'Apple Inc.',
      current_price: '$242.80',
      price_change: '+1.35%',
      volume: '52.3M',
      technical_summary: 'Trading above 50-day SMA ($238.40). RSI at 58, neutral territory. MACD bullish crossover confirmed yesterday. Bollinger Bands widening, suggesting increased volatility ahead.',
      news_summary: 'Apple Vision Pro 2 announcement expected at WWDC. Services revenue continues strong growth trajectory. New AI features for iOS 20 generating positive analyst sentiment.',
      sentiment: 'Bullish',
      recommendation: 'BUY',
      confidence: 'High',
      risk_level: 'Low',
      key_levels: 'Support: $235.00, Resistance: $248.50',
      rationale: 'Strong services growth, AI product pipeline, and technical momentum support a buy recommendation. The stock is well-positioned for continued upside with manageable downside risk.'
    },
    {
      ticker: 'NVDA',
      company_name: 'NVIDIA Corporation',
      current_price: '$148.60',
      price_change: '+3.20%',
      volume: '78.1M',
      technical_summary: 'Breaking out above key resistance at $145. RSI at 67, approaching overbought. Strong volume confirmation on breakout. 200-day SMA at $128 provides solid floor.',
      news_summary: 'Q4 earnings beat expectations by 12%. Data center revenue up 85% YoY. New Blackwell Ultra chip announcement received enthusiastically. Multiple analyst upgrades today.',
      sentiment: 'Very Bullish',
      recommendation: 'BUY',
      confidence: 'High',
      risk_level: 'Medium',
      key_levels: 'Support: $140.00, Resistance: $155.00',
      rationale: 'AI infrastructure demand remains insatiable. Earnings momentum and new product cycle justify premium valuation. Watch RSI for potential short-term overbought pullback.'
    },
    {
      ticker: 'TSLA',
      company_name: 'Tesla, Inc.',
      current_price: '$345.20',
      price_change: '-0.85%',
      volume: '41.7M',
      technical_summary: 'Trading between 50-day and 200-day SMA. RSI at 44, neutral-bearish. MACD trending negative. Volume declining on down days, suggesting sellers losing conviction.',
      news_summary: 'FSD v13 rollout progressing but regulatory uncertainty remains. China sales data mixed. Energy storage segment showing strong growth. Robotaxi timeline questioned by analysts.',
      sentiment: 'Neutral',
      recommendation: 'HOLD',
      confidence: 'Medium',
      risk_level: 'High',
      key_levels: 'Support: $330.00, Resistance: $360.00',
      rationale: 'Valuation stretched relative to near-term auto deliveries. Energy and AI optionality provide upside but execution risks remain elevated. Wait for clearer directional signal.'
    },
    {
      ticker: 'JPM',
      company_name: 'JPMorgan Chase & Co.',
      current_price: '$248.50',
      price_change: '+0.62%',
      volume: '8.9M',
      technical_summary: 'Consolidating near all-time highs. RSI at 55. Strong uptrend intact with rising 50-day SMA. Low volatility environment.',
      news_summary: 'Net interest income guidance raised. Investment banking fees recovering strongly. Credit quality remains solid with reserve releases expected.',
      sentiment: 'Bullish',
      recommendation: 'BUY',
      confidence: 'Medium',
      risk_level: 'Low',
      key_levels: 'Support: $240.00, Resistance: $255.00',
      rationale: 'Best-in-class bank execution with diversified revenue streams. Rate environment supportive. Attractive valuation relative to earnings growth.'
    },
    {
      ticker: 'GOOGL',
      company_name: 'Alphabet Inc.',
      current_price: '$185.30',
      price_change: '+0.95%',
      volume: '22.4M',
      technical_summary: 'Above all major moving averages. RSI at 52, neutral. MACD flat, awaiting catalyst. Support cluster at $180.',
      news_summary: 'Gemini 2.0 adoption accelerating in enterprise. YouTube ad revenue growing 15% YoY. Cloud division approaching profitability milestone. Antitrust concerns linger.',
      sentiment: 'Moderately Bullish',
      recommendation: 'BUY',
      confidence: 'Medium',
      risk_level: 'Medium',
      key_levels: 'Support: $178.00, Resistance: $192.00',
      rationale: 'AI integration across products driving engagement. Cloud growth inflecting positively. Regulatory overhang creates entry opportunities for long-term investors.'
    }
  ],
  market_context: 'The current market environment favors quality growth stocks with strong AI exposure. The Federal Reserve is expected to begin rate cuts in Q2 2026, providing tailwinds for equity valuations. Geopolitical risks remain manageable but warrant monitoring. Sector rotation from defensive to cyclical names suggests broadening market participation.',
  disclaimer: 'This report is generated by AI for informational purposes only and does not constitute financial advice. Past performance is not indicative of future results. Always conduct your own research and consult a qualified financial advisor before making investment decisions.'
}

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------
interface MarketOverview {
  sp500_performance: string
  nasdaq_performance: string
  dow_performance: string
  overall_sentiment: string
  key_themes: string
}

interface StockAnalysis {
  ticker: string
  company_name: string
  current_price: string
  price_change: string
  volume: string
  technical_summary: string
  news_summary: string
  sentiment: string
  recommendation: string
  confidence: string
  risk_level: string
  key_levels: string
  rationale: string
}

interface StockAnalysisReport {
  report_title: string
  report_date: string
  executive_summary: string
  market_overview: MarketOverview
  stock_analyses: StockAnalysis[]
  market_context: string
  disclaimer: string
}

interface SavedReport {
  id: string
  date: string
  report: StockAnalysisReport
}

interface AppSettings {
  email: string
  deliveryHour: string
  timezone: string
  watchlist: string[]
  sections: {
    executive_summary: boolean
    price_movements: boolean
    technical_indicators: boolean
    news_events: boolean
    analyst_ratings: boolean
    recommendations: boolean
  }
}

interface ScheduleInfo {
  id: string
  is_active: boolean
  cron_expression: string
  timezone: string
  next_run_time: string | null
  last_run_at: string | null
  last_run_success: boolean | null
}

interface ExecutionLog {
  id: string
  executed_at: string
  success: boolean
  error_message: string | null
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-medium text-sm mt-3 mb-1 tracking-wider">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-medium text-base mt-3 mb-1 tracking-wider">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-medium text-lg mt-4 mb-2 tracking-wider">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm font-light leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm font-light leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm font-light leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-medium">{part}</strong> : part
  )
}

function getRecommendationColor(rec: string): string {
  const r = (rec ?? '').toUpperCase()
  if (r === 'BUY' || r === 'STRONG BUY') return 'bg-emerald-500 text-white'
  if (r === 'SELL' || r === 'STRONG SELL') return 'bg-red-500 text-white'
  return 'bg-amber-500 text-white'
}

function getSentimentColor(sentiment: string): string {
  const s = (sentiment ?? '').toLowerCase()
  if (s.includes('bull')) return 'text-emerald-600'
  if (s.includes('bear')) return 'text-red-600'
  return 'text-amber-600'
}

function getPriceChangeColor(change: string): string {
  const c = (change ?? '')
  if (c.startsWith('+')) return 'text-emerald-600'
  if (c.startsWith('-')) return 'text-red-600'
  return 'text-foreground'
}

function getConfidenceBadge(confidence: string): string {
  const c = (confidence ?? '').toLowerCase()
  if (c === 'high') return 'bg-emerald-100 text-emerald-700 border-emerald-200'
  if (c === 'low') return 'bg-red-100 text-red-700 border-red-200'
  return 'bg-amber-100 text-amber-700 border-amber-200'
}

function getRiskBadge(risk: string): string {
  const r = (risk ?? '').toLowerCase()
  if (r === 'low') return 'bg-emerald-100 text-emerald-700 border-emerald-200'
  if (r === 'high') return 'bg-red-100 text-red-700 border-red-200'
  return 'bg-amber-100 text-amber-700 border-amber-200'
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9)
}

const defaultSettings: AppSettings = {
  email: '',
  deliveryHour: '7',
  timezone: 'America/New_York',
  watchlist: [...DEFAULT_WATCHLIST],
  sections: {
    executive_summary: true,
    price_movements: true,
    technical_indicators: true,
    news_events: true,
    analyst_ratings: true,
    recommendations: true,
  }
}

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-medium mb-2 tracking-wider">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm font-light">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground text-sm tracking-wider">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Sub-components (defined before Page)
// ---------------------------------------------------------------------------

function MarketBar({ overview }: { overview: MarketOverview | null }) {
  if (!overview) return null
  const items = [
    { label: 'S&P 500', value: overview.sp500_performance },
    { label: 'NASDAQ', value: overview.nasdaq_performance },
    { label: 'DOW', value: overview.dow_performance },
  ]
  return (
    <div className="flex flex-wrap gap-4 p-4 border border-border bg-card">
      {items.map((item) => {
        const isPositive = (item.value ?? '').startsWith('+')
        const isNegative = (item.value ?? '').startsWith('-')
        return (
          <div key={item.label} className="flex items-center gap-2 px-4 py-2 bg-secondary">
            <span className="text-xs font-normal tracking-wider text-muted-foreground uppercase">{item.label}</span>
            <span className={cn('text-sm font-normal tracking-wider', isPositive ? 'text-emerald-600' : isNegative ? 'text-red-600' : 'text-foreground')}>
              {isPositive ? '\u2191' : isNegative ? '\u2193' : ''} {item.value ?? 'N/A'}
            </span>
          </div>
        )
      })}
      {overview.overall_sentiment && (
        <div className="flex items-center gap-2 px-4 py-2 bg-secondary ml-auto">
          <span className="text-xs font-normal tracking-wider text-muted-foreground uppercase">Sentiment</span>
          <span className={cn('text-sm font-normal tracking-wider', getSentimentColor(overview.overall_sentiment))}>
            {overview.overall_sentiment}
          </span>
        </div>
      )}
    </div>
  )
}

function StockQuickCard({ stock }: { stock: StockAnalysis }) {
  return (
    <Card className="border border-border shadow-none">
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h4 className="font-normal tracking-wider text-sm">{stock.ticker ?? ''}</h4>
            <p className="text-xs text-muted-foreground font-light">{stock.company_name ?? ''}</p>
          </div>
          <span className={cn('px-2 py-0.5 text-xs font-normal tracking-wider', getRecommendationColor(stock.recommendation ?? ''))}>
            {(stock.recommendation ?? 'N/A').toUpperCase()}
          </span>
        </div>
        <div className="flex items-baseline gap-2 mb-3">
          <span className="text-lg font-normal tracking-wider">{stock.current_price ?? 'N/A'}</span>
          <span className={cn('text-sm font-light', getPriceChangeColor(stock.price_change ?? ''))}>
            {stock.price_change ?? ''}
          </span>
        </div>
        <div className="flex gap-2 flex-wrap">
          <span className={cn('text-[10px] px-2 py-0.5 border font-normal tracking-wider', getConfidenceBadge(stock.confidence ?? ''))}>
            {stock.confidence ?? 'N/A'} Confidence
          </span>
          <span className={cn('text-[10px] px-2 py-0.5 border font-normal tracking-wider', getRiskBadge(stock.risk_level ?? ''))}>
            {stock.risk_level ?? 'N/A'} Risk
          </span>
        </div>
        <div className="mt-3 pt-3 border-t border-border">
          <p className="text-xs text-muted-foreground font-light">Vol: {stock.volume ?? 'N/A'}</p>
          <p className="text-xs text-muted-foreground font-light mt-1">{stock.key_levels ?? ''}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function CollapsibleSection({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  return (
    <div className="border border-border">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-secondary/50 transition-colors"
      >
        <span className="text-sm font-normal tracking-wider uppercase">{title}</span>
        <span className="text-muted-foreground text-xs">{isOpen ? '\u2212' : '+'}</span>
      </button>
      {isOpen && (
        <div className="px-4 pb-4">
          {children}
        </div>
      )}
    </div>
  )
}

function ReportDetailView({ report, settings }: { report: StockAnalysisReport; settings: AppSettings }) {
  const stocks = Array.isArray(report?.stock_analyses) ? report.stock_analyses : []

  return (
    <div className="space-y-0">
      {settings.sections.executive_summary && report?.executive_summary && (
        <CollapsibleSection title="Executive Summary" defaultOpen={true}>
          <div className="text-sm font-light leading-loose text-foreground">
            {renderMarkdown(report.executive_summary)}
          </div>
        </CollapsibleSection>
      )}

      {settings.sections.price_movements && stocks.length > 0 && (
        <CollapsibleSection title="Price Movements" defaultOpen={true}>
          <div className="space-y-3">
            {stocks.map((s) => (
              <div key={s.ticker ?? generateId()} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                <div>
                  <span className="text-sm font-normal tracking-wider">{s.ticker ?? ''}</span>
                  <span className="text-xs text-muted-foreground font-light ml-2">{s.company_name ?? ''}</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-normal tracking-wider mr-2">{s.current_price ?? 'N/A'}</span>
                  <span className={cn('text-sm font-light', getPriceChangeColor(s.price_change ?? ''))}>
                    {s.price_change ?? ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {settings.sections.technical_indicators && stocks.length > 0 && (
        <CollapsibleSection title="Technical Indicators">
          <div className="space-y-4">
            {stocks.map((s) => (
              <div key={s.ticker ?? generateId()} className="pb-3 border-b border-border last:border-0">
                <h5 className="text-sm font-normal tracking-wider mb-1">{s.ticker ?? ''}</h5>
                <p className="text-xs text-muted-foreground font-light leading-relaxed">{s.technical_summary ?? ''}</p>
                {s.key_levels && (
                  <p className="text-xs text-muted-foreground font-light mt-1">{s.key_levels}</p>
                )}
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {settings.sections.news_events && stocks.length > 0 && (
        <CollapsibleSection title="News & Events">
          <div className="space-y-4">
            {stocks.map((s) => (
              <div key={s.ticker ?? generateId()} className="pb-3 border-b border-border last:border-0">
                <div className="flex items-center gap-2 mb-1">
                  <h5 className="text-sm font-normal tracking-wider">{s.ticker ?? ''}</h5>
                  <span className={cn('text-xs font-light', getSentimentColor(s.sentiment ?? ''))}>
                    {s.sentiment ?? ''}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground font-light leading-relaxed">{s.news_summary ?? ''}</p>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {settings.sections.recommendations && stocks.length > 0 && (
        <CollapsibleSection title="AI Recommendations" defaultOpen={true}>
          <div className="space-y-4">
            {stocks.map((s) => (
              <div key={s.ticker ?? generateId()} className="pb-4 border-b border-border last:border-0">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-sm font-normal tracking-wider">{s.ticker ?? ''}</span>
                  <span className={cn('px-2 py-0.5 text-xs font-normal tracking-wider', getRecommendationColor(s.recommendation ?? ''))}>
                    {(s.recommendation ?? 'N/A').toUpperCase()}
                  </span>
                  <span className={cn('text-[10px] px-2 py-0.5 border font-normal tracking-wider', getConfidenceBadge(s.confidence ?? ''))}>
                    {s.confidence ?? ''} Confidence
                  </span>
                  <span className={cn('text-[10px] px-2 py-0.5 border font-normal tracking-wider', getRiskBadge(s.risk_level ?? ''))}>
                    {s.risk_level ?? ''} Risk
                  </span>
                </div>
                <p className="text-xs text-muted-foreground font-light leading-relaxed">{s.rationale ?? ''}</p>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {report?.market_context && (
        <CollapsibleSection title="Market Context">
          <p className="text-sm font-light leading-loose text-muted-foreground">{report.market_context}</p>
        </CollapsibleSection>
      )}

      {report?.disclaimer && (
        <div className="p-4 bg-secondary border-t border-border">
          <p className="text-[10px] text-muted-foreground font-light leading-relaxed italic">{report.disclaimer}</p>
        </div>
      )}
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex gap-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-10 w-40" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <div className="lg:col-span-2 space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </div>
  )
}

function AnalyzingOverlay() {
  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="text-center p-8">
        <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mx-auto mb-4" />
        <h3 className="font-serif text-xl font-normal tracking-wider mb-2">Analyzing Markets</h3>
        <p className="text-sm text-muted-foreground font-light tracking-wider">
          Coordinating data collection, news analysis, and recommendations...
        </p>
        <p className="text-xs text-muted-foreground font-light tracking-wider mt-2">
          This may take a minute
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------
export default function Page() {
  // State
  const [currentReport, setCurrentReport] = useState<StockAnalysisReport | null>(null)
  const [savedReports, setSavedReports] = useState<SavedReport[]>([])
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null)
  const [settings, setSettings] = useState<AppSettings>(defaultSettings)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Email send state
  const [showEmailInput, setShowEmailInput] = useState(false)
  const [sendEmail, setSendEmail] = useState('')
  const [sendingEmail, setSendingEmail] = useState(false)
  const [emailStatus, setEmailStatus] = useState<string | null>(null)

  // Watchlist state
  const [tickerInput, setTickerInput] = useState('')

  // Schedule state
  const [scheduleInfo, setScheduleInfo] = useState<ScheduleInfo | null>(null)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleError, setScheduleError] = useState<string | null>(null)
  const [scheduleSuccess, setScheduleSuccess] = useState<string | null>(null)

  // Settings saved state
  const [settingsSaved, setSettingsSaved] = useState(false)

  // Display report (either sample or real)
  const displayReport = showSampleData ? SAMPLE_REPORT : currentReport

  // Load from localStorage
  useEffect(() => {
    try {
      const storedReports = localStorage.getItem('stockpulse_reports')
      if (storedReports) {
        const parsed = JSON.parse(storedReports)
        if (Array.isArray(parsed)) setSavedReports(parsed)
      }
      const storedSettings = localStorage.getItem('stockpulse_settings')
      if (storedSettings) {
        const parsed = JSON.parse(storedSettings)
        setSettings({ ...defaultSettings, ...parsed, sections: { ...defaultSettings.sections, ...parsed?.sections } })
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save reports to localStorage
  const saveReportsToStorage = useCallback((reports: SavedReport[]) => {
    try {
      localStorage.setItem('stockpulse_reports', JSON.stringify(reports))
    } catch {
      // ignore
    }
  }, [])

  // Save settings to localStorage
  const saveSettings = useCallback(() => {
    try {
      localStorage.setItem('stockpulse_settings', JSON.stringify(settings))
      setSettingsSaved(true)
      setTimeout(() => setSettingsSaved(false), 3000)
    } catch {
      // ignore
    }
  }, [settings])

  // Fetch schedule info
  const fetchScheduleInfo = useCallback(async () => {
    setScheduleLoading(true)
    setScheduleError(null)
    try {
      const result = await listSchedules()
      if (result.success) {
        const schedules = Array.isArray(result.schedules) ? result.schedules : []
        const found = schedules.find(s => s.id === SCHEDULE_ID)
        if (found) {
          setScheduleInfo({
            id: found.id,
            is_active: found.is_active,
            cron_expression: found.cron_expression,
            timezone: found.timezone,
            next_run_time: found.next_run_time,
            last_run_at: found.last_run_at,
            last_run_success: found.last_run_success,
          })
        }
      }
      const logsResult = await getScheduleLogs(SCHEDULE_ID, { limit: 5 })
      if (logsResult.success) {
        const execs = Array.isArray(logsResult.executions) ? logsResult.executions : []
        setScheduleLogs(execs.map(e => ({
          id: e.id,
          executed_at: e.executed_at,
          success: e.success,
          error_message: e.error_message,
        })))
      }
    } catch {
      setScheduleError('Failed to load schedule information')
    }
    setScheduleLoading(false)
  }, [])

  // Generate report
  const generateReport = useCallback(async () => {
    setLoading(true)
    setError(null)
    setSuccessMessage(null)
    setActiveAgentId(COORDINATOR_AGENT_ID)

    try {
      const watchlistStr = settings.watchlist.join(', ')
      const message = `Generate a comprehensive morning stock analysis report for the following stocks: ${watchlistStr}. Include market overview, price movements, technical analysis, news summary, sentiment, and buy/hold/sell recommendations with confidence levels and risk assessments.`

      const result = await callAIAgent(message, COORDINATOR_AGENT_ID)

      if (result.success) {
        const parsed = parseLLMJson(result.response)

        const report: StockAnalysisReport = {
          report_title: parsed?.report_title ?? 'Stock Analysis Report',
          report_date: parsed?.report_date ?? new Date().toISOString().split('T')[0],
          executive_summary: parsed?.executive_summary ?? '',
          market_overview: {
            sp500_performance: parsed?.market_overview?.sp500_performance ?? '',
            nasdaq_performance: parsed?.market_overview?.nasdaq_performance ?? '',
            dow_performance: parsed?.market_overview?.dow_performance ?? '',
            overall_sentiment: parsed?.market_overview?.overall_sentiment ?? '',
            key_themes: parsed?.market_overview?.key_themes ?? '',
          },
          stock_analyses: Array.isArray(parsed?.stock_analyses)
            ? parsed.stock_analyses.map((s: Record<string, unknown>) => ({
                ticker: (s?.ticker as string) ?? '',
                company_name: (s?.company_name as string) ?? '',
                current_price: (s?.current_price as string) ?? '',
                price_change: (s?.price_change as string) ?? '',
                volume: (s?.volume as string) ?? '',
                technical_summary: (s?.technical_summary as string) ?? '',
                news_summary: (s?.news_summary as string) ?? '',
                sentiment: (s?.sentiment as string) ?? '',
                recommendation: (s?.recommendation as string) ?? '',
                confidence: (s?.confidence as string) ?? '',
                risk_level: (s?.risk_level as string) ?? '',
                key_levels: (s?.key_levels as string) ?? '',
                rationale: (s?.rationale as string) ?? '',
              }))
            : [],
          market_context: parsed?.market_context ?? '',
          disclaimer: parsed?.disclaimer ?? '',
        }

        setCurrentReport(report)
        setShowSampleData(false)

        const saved: SavedReport = {
          id: generateId(),
          date: report.report_date || new Date().toISOString(),
          report,
        }
        const updated = [saved, ...savedReports]
        setSavedReports(updated)
        saveReportsToStorage(updated)
        setSuccessMessage('Report generated successfully')
        setTimeout(() => setSuccessMessage(null), 4000)
      } else {
        setError(result.error ?? 'Failed to generate report. Please try again.')
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    }

    setActiveAgentId(null)
    setLoading(false)
  }, [settings.watchlist, savedReports, saveReportsToStorage])

  // Send email
  const handleSendEmail = useCallback(async () => {
    if (!sendEmail) return
    setSendingEmail(true)
    setEmailStatus(null)
    setActiveAgentId(EMAIL_AGENT_ID)

    try {
      const reportToSend = displayReport
      if (!reportToSend) {
        setEmailStatus('No report to send')
        setSendingEmail(false)
        setActiveAgentId(null)
        return
      }

      const message = `Send the following stock analysis report to ${sendEmail}. Report: ${JSON.stringify(reportToSend)}`
      const result = await callAIAgent(message, EMAIL_AGENT_ID)

      if (result.success) {
        const parsed = parseLLMJson(result.response)
        setEmailStatus(parsed?.message ?? 'Report sent successfully')
        setShowEmailInput(false)
        setSendEmail('')
      } else {
        setEmailStatus(result.error ?? 'Failed to send email')
      }
    } catch {
      setEmailStatus('Failed to send email')
    }

    setActiveAgentId(null)
    setSendingEmail(false)
    setTimeout(() => setEmailStatus(null), 5000)
  }, [sendEmail, displayReport])

  // Toggle schedule
  const handleToggleSchedule = useCallback(async () => {
    if (!scheduleInfo) return
    setScheduleLoading(true)
    setScheduleError(null)
    setScheduleSuccess(null)

    try {
      if (scheduleInfo.is_active) {
        const result = await pauseSchedule(SCHEDULE_ID)
        if (result.success) {
          setScheduleSuccess('Schedule paused')
        } else {
          setScheduleError('Failed to pause schedule')
        }
      } else {
        const result = await resumeSchedule(SCHEDULE_ID)
        if (result.success) {
          setScheduleSuccess('Schedule resumed')
        } else {
          setScheduleError('Failed to resume schedule')
        }
      }
      await fetchScheduleInfo()
    } catch {
      setScheduleError('Failed to toggle schedule')
    }

    setScheduleLoading(false)
    setTimeout(() => setScheduleSuccess(null), 3000)
  }, [scheduleInfo, fetchScheduleInfo])

  // Trigger schedule now
  const handleTriggerNow = useCallback(async () => {
    setScheduleLoading(true)
    setScheduleError(null)
    setScheduleSuccess(null)

    try {
      const result = await triggerScheduleNow(SCHEDULE_ID)
      if (result.success) {
        setScheduleSuccess('Schedule triggered manually')
      } else {
        setScheduleError('Failed to trigger schedule')
      }
    } catch {
      setScheduleError('Failed to trigger schedule')
    }

    setScheduleLoading(false)
    setTimeout(() => setScheduleSuccess(null), 3000)
  }, [])

  // Add ticker
  const addTicker = useCallback(() => {
    const ticker = tickerInput.trim().toUpperCase()
    if (ticker && !settings.watchlist.includes(ticker)) {
      setSettings(prev => ({
        ...prev,
        watchlist: [...prev.watchlist, ticker],
      }))
    }
    setTickerInput('')
  }, [tickerInput, settings.watchlist])

  // Remove ticker
  const removeTicker = useCallback((ticker: string) => {
    setSettings(prev => ({
      ...prev,
      watchlist: prev.watchlist.filter(t => t !== ticker),
    }))
  }, [])

  // Agent info
  const agents = [
    { id: COORDINATOR_AGENT_ID, name: 'Stock Analysis Coordinator', purpose: 'Orchestrates sub-agents and aggregates the final report' },
    { id: EMAIL_AGENT_ID, name: 'Email Delivery Agent', purpose: 'Formats and sends reports via email' },
    { id: '69986d2a0c34a42cc6b18602', name: 'Market Data Agent', purpose: 'Fetches real-time prices and technical indicators' },
    { id: '69986d2bafc03b530a02759a', name: 'News & Sentiment Agent', purpose: 'Collects news, sentiment, and analyst ratings' },
    { id: '69986d3d0c34a42cc6b18605', name: 'Recommendations Agent', purpose: 'Generates buy/hold/sell recommendations' },
  ]

  const stocks = displayReport ? (Array.isArray(displayReport.stock_analyses) ? displayReport.stock_analyses : []) : []

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground">
        {loading && <AnalyzingOverlay />}

        {/* Header */}
        <header className="border-b border-border bg-card">
          <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
            <div>
              <h1 className="font-serif text-2xl font-normal tracking-wider">StockPulse</h1>
              <p className="text-xs text-muted-foreground font-light tracking-wider mt-1">Daily Stock Analysis Intelligence</p>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground font-light tracking-wider cursor-pointer">
                Sample Data
              </Label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
              />
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="max-w-7xl mx-auto px-6 py-8">
          <Tabs defaultValue="dashboard" className="w-full">
            <TabsList className="bg-transparent border-b border-border w-full justify-start gap-0 h-auto p-0">
              <TabsTrigger
                value="dashboard"
                className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary text-xs font-normal tracking-wider uppercase px-6 py-3 rounded-none"
              >
                Dashboard
              </TabsTrigger>
              <TabsTrigger
                value="history"
                className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary text-xs font-normal tracking-wider uppercase px-6 py-3 rounded-none"
              >
                Report History
              </TabsTrigger>
              <TabsTrigger
                value="settings"
                onClick={() => fetchScheduleInfo()}
                className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary text-xs font-normal tracking-wider uppercase px-6 py-3 rounded-none"
              >
                Settings
              </TabsTrigger>
            </TabsList>

            {/* ============================================================= */}
            {/* DASHBOARD TAB */}
            {/* ============================================================= */}
            <TabsContent value="dashboard" className="mt-6">
              {/* Success / Error banners */}
              {successMessage && (
                <div className="mb-4 p-3 border border-emerald-200 bg-emerald-50 text-emerald-700 text-sm font-light tracking-wider">
                  {successMessage}
                </div>
              )}
              {error && (
                <div className="mb-4 p-3 border border-red-200 bg-red-50 text-red-700 text-sm font-light tracking-wider flex items-center justify-between">
                  <span>{error}</span>
                  <button onClick={() => { setError(null); generateReport() }} className="text-xs underline ml-4">
                    Retry
                  </button>
                </div>
              )}
              {emailStatus && (
                <div className={cn('mb-4 p-3 border text-sm font-light tracking-wider', emailStatus.toLowerCase().includes('fail') ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700')}>
                  {emailStatus}
                </div>
              )}

              {/* CTA Buttons */}
              <div className="flex flex-wrap gap-3 mb-6">
                <Button
                  onClick={generateReport}
                  disabled={loading}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-normal tracking-wider uppercase px-6 py-2 shadow-none"
                >
                  {loading ? 'Generating...' : 'Generate Now'}
                </Button>
                {displayReport && (
                  <>
                    {!showEmailInput ? (
                      <Button
                        variant="outline"
                        onClick={() => { setShowEmailInput(true); setSendEmail(settings.email ?? '') }}
                        className="text-xs font-normal tracking-wider uppercase px-6 py-2 shadow-none"
                      >
                        Send Report
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Input
                          type="email"
                          placeholder="recipient@email.com"
                          value={sendEmail}
                          onChange={(e) => setSendEmail(e.target.value)}
                          className="w-64 text-sm font-light h-9"
                        />
                        <Button
                          onClick={handleSendEmail}
                          disabled={sendingEmail || !sendEmail}
                          className="bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-normal tracking-wider uppercase px-4 py-2 shadow-none h-9"
                        >
                          {sendingEmail ? 'Sending...' : 'Send'}
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => { setShowEmailInput(false); setSendEmail('') }}
                          className="text-xs px-2 h-9"
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Empty state */}
              {!displayReport && !loading && (
                <Card className="border border-border shadow-none">
                  <CardContent className="p-12 text-center">
                    <div className="w-16 h-16 border-2 border-border mx-auto mb-6 flex items-center justify-center">
                      <span className="text-2xl text-muted-foreground font-serif">SP</span>
                    </div>
                    <h3 className="font-serif text-lg font-normal tracking-wider mb-2">Welcome to StockPulse</h3>
                    <p className="text-sm text-muted-foreground font-light tracking-wider max-w-md mx-auto leading-relaxed mb-6">
                      Configure your watchlist in Settings, then click &ldquo;Generate Now&rdquo; to receive your first AI-powered stock analysis report.
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {settings.watchlist.slice(0, 5).map((t) => (
                        <span key={t} className="px-3 py-1 bg-secondary text-xs font-normal tracking-wider text-muted-foreground">
                          {t}
                        </span>
                      ))}
                      {settings.watchlist.length > 5 && (
                        <span className="px-3 py-1 bg-secondary text-xs font-normal tracking-wider text-muted-foreground">
                          +{settings.watchlist.length - 5} more
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Report content */}
              {displayReport && (
                <div className="space-y-6">
                  {/* Report header */}
                  <div className="flex items-baseline justify-between">
                    <div>
                      <h2 className="font-serif text-xl font-normal tracking-wider">{displayReport.report_title ?? 'Analysis Report'}</h2>
                      <p className="text-xs text-muted-foreground font-light tracking-wider mt-1">{displayReport.report_date ?? ''}</p>
                    </div>
                    {displayReport.market_overview?.key_themes && (
                      <p className="text-xs text-muted-foreground font-light tracking-wider max-w-sm text-right hidden lg:block">
                        {displayReport.market_overview.key_themes}
                      </p>
                    )}
                  </div>

                  {/* Market bar */}
                  <MarketBar overview={displayReport.market_overview ?? null} />

                  {/* Two-column layout */}
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    {/* Left: Full report */}
                    <div className="lg:col-span-3">
                      <Card className="border border-border shadow-none overflow-hidden">
                        <CardHeader className="pb-0 px-0 pt-0">
                          <div className="px-4 py-3 border-b border-border bg-secondary/30">
                            <CardTitle className="text-xs font-normal tracking-wider uppercase text-muted-foreground">Full Analysis Report</CardTitle>
                          </div>
                        </CardHeader>
                        <CardContent className="p-0">
                          <ReportDetailView report={displayReport} settings={settings} />
                        </CardContent>
                      </Card>
                    </div>

                    {/* Right: Stock quick cards */}
                    <div className="lg:col-span-2">
                      <div className="mb-3">
                        <h3 className="text-xs font-normal tracking-wider uppercase text-muted-foreground">Stock Overview</h3>
                      </div>
                      <ScrollArea className="h-[700px]">
                        <div className="space-y-3 pr-2">
                          {stocks.map((s) => (
                            <StockQuickCard key={s.ticker ?? generateId()} stock={s} />
                          ))}
                        </div>
                      </ScrollArea>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* ============================================================= */}
            {/* HISTORY TAB */}
            {/* ============================================================= */}
            <TabsContent value="history" className="mt-6">
              {savedReports.length === 0 ? (
                <Card className="border border-border shadow-none">
                  <CardContent className="p-12 text-center">
                    <div className="w-16 h-16 border-2 border-border mx-auto mb-6 flex items-center justify-center">
                      <span className="text-xl text-muted-foreground font-light">0</span>
                    </div>
                    <h3 className="font-serif text-lg font-normal tracking-wider mb-2">No Reports Yet</h3>
                    <p className="text-sm text-muted-foreground font-light tracking-wider max-w-md mx-auto leading-relaxed">
                      Your first analysis runs tomorrow morning, or click &ldquo;Generate Now&rdquo; on the Dashboard to create one immediately.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-0">
                  {savedReports.map((saved) => {
                    const isExpanded = expandedReportId === saved.id
                    const report = saved.report
                    const stocksArr = Array.isArray(report?.stock_analyses) ? report.stock_analyses : []
                    const buys = stocksArr.filter(s => (s.recommendation ?? '').toUpperCase() === 'BUY').length
                    const holds = stocksArr.filter(s => (s.recommendation ?? '').toUpperCase() === 'HOLD').length
                    const sells = stocksArr.filter(s => (s.recommendation ?? '').toUpperCase() === 'SELL').length

                    return (
                      <div key={saved.id} className="border border-border border-b-0 last:border-b">
                        <button
                          onClick={() => setExpandedReportId(isExpanded ? null : saved.id)}
                          className="w-full p-4 text-left hover:bg-secondary/30 transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-sm font-normal tracking-wider">{report?.report_title ?? 'Report'}</h4>
                              <p className="text-xs text-muted-foreground font-light tracking-wider mt-1">{saved.date}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              {buys > 0 && (
                                <span className="text-[10px] px-2 py-0.5 bg-emerald-500 text-white font-normal tracking-wider">
                                  {buys} BUY
                                </span>
                              )}
                              {holds > 0 && (
                                <span className="text-[10px] px-2 py-0.5 bg-amber-500 text-white font-normal tracking-wider">
                                  {holds} HOLD
                                </span>
                              )}
                              {sells > 0 && (
                                <span className="text-[10px] px-2 py-0.5 bg-red-500 text-white font-normal tracking-wider">
                                  {sells} SELL
                                </span>
                              )}
                              <span className="text-xs text-muted-foreground ml-2">{isExpanded ? '\u2212' : '+'}</span>
                            </div>
                          </div>
                          {!isExpanded && report?.executive_summary && (
                            <p className="text-xs text-muted-foreground font-light mt-2 line-clamp-2 leading-relaxed">
                              {report.executive_summary}
                            </p>
                          )}
                        </button>
                        {isExpanded && (
                          <div className="border-t border-border">
                            <ReportDetailView report={report} settings={settings} />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </TabsContent>

            {/* ============================================================= */}
            {/* SETTINGS TAB */}
            {/* ============================================================= */}
            <TabsContent value="settings" className="mt-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Email Configuration */}
                <Card className="border border-border shadow-none">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-xs font-normal tracking-wider uppercase text-muted-foreground">Email Configuration</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label className="text-xs font-normal tracking-wider text-muted-foreground uppercase mb-2 block">Delivery Email</Label>
                      <Input
                        type="email"
                        placeholder="your@email.com"
                        value={settings.email}
                        onChange={(e) => setSettings(prev => ({ ...prev, email: e.target.value }))}
                        className="text-sm font-light"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-xs font-normal tracking-wider text-muted-foreground uppercase mb-2 block">Delivery Hour</Label>
                        <select
                          value={settings.deliveryHour}
                          onChange={(e) => setSettings(prev => ({ ...prev, deliveryHour: e.target.value }))}
                          className="w-full h-10 px-3 text-sm font-light bg-background border border-input focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          {Array.from({ length: 24 }, (_, i) => (
                            <option key={i} value={String(i)}>{String(i).padStart(2, '0')}:00</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label className="text-xs font-normal tracking-wider text-muted-foreground uppercase mb-2 block">Timezone</Label>
                        <select
                          value={settings.timezone}
                          onChange={(e) => setSettings(prev => ({ ...prev, timezone: e.target.value }))}
                          className="w-full h-10 px-3 text-sm font-light bg-background border border-input focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          <option value="America/New_York">Eastern (ET)</option>
                          <option value="America/Chicago">Central (CT)</option>
                          <option value="America/Denver">Mountain (MT)</option>
                          <option value="America/Los_Angeles">Pacific (PT)</option>
                          <option value="UTC">UTC</option>
                          <option value="Europe/London">London (GMT)</option>
                          <option value="Asia/Tokyo">Tokyo (JST)</option>
                          <option value="Asia/Kolkata">India (IST)</option>
                        </select>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Stock Watchlist */}
                <Card className="border border-border shadow-none">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-xs font-normal tracking-wider uppercase text-muted-foreground">Stock Watchlist</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Add ticker (e.g. AAPL)"
                        value={tickerInput}
                        onChange={(e) => setTickerInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') addTicker() }}
                        className="text-sm font-light flex-1"
                      />
                      <Button
                        onClick={addTicker}
                        disabled={!tickerInput.trim()}
                        variant="outline"
                        className="text-xs font-normal tracking-wider uppercase px-4 shadow-none"
                      >
                        Add
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {settings.watchlist.map((ticker) => (
                        <span
                          key={ticker}
                          className="group flex items-center gap-1 px-3 py-1.5 bg-secondary text-xs font-normal tracking-wider text-secondary-foreground cursor-default"
                        >
                          {ticker}
                          <button
                            onClick={() => removeTicker(ticker)}
                            className="ml-1 text-muted-foreground hover:text-destructive transition-colors text-xs"
                          >
                            x
                          </button>
                        </span>
                      ))}
                    </div>
                    {settings.watchlist.length === 0 && (
                      <p className="text-xs text-muted-foreground font-light">No stocks in watchlist. Add tickers above.</p>
                    )}
                  </CardContent>
                </Card>

                {/* Analysis Preferences */}
                <Card className="border border-border shadow-none">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-xs font-normal tracking-wider uppercase text-muted-foreground">Analysis Sections</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {[
                      { key: 'executive_summary' as const, label: 'Executive Summary' },
                      { key: 'price_movements' as const, label: 'Price Movements' },
                      { key: 'technical_indicators' as const, label: 'Technical Indicators' },
                      { key: 'news_events' as const, label: 'News & Events' },
                      { key: 'analyst_ratings' as const, label: 'Analyst Ratings' },
                      { key: 'recommendations' as const, label: 'AI Recommendations' },
                    ].map((section) => (
                      <div key={section.key} className="flex items-center justify-between py-2">
                        <Label className="text-sm font-light cursor-pointer">{section.label}</Label>
                        <Switch
                          checked={settings.sections[section.key]}
                          onCheckedChange={(checked) =>
                            setSettings(prev => ({
                              ...prev,
                              sections: { ...prev.sections, [section.key]: checked },
                            }))
                          }
                        />
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* Schedule Management */}
                <Card className="border border-border shadow-none">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-xs font-normal tracking-wider uppercase text-muted-foreground">Schedule Management</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {scheduleLoading && !scheduleInfo && (
                      <div className="space-y-3">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-4 w-36" />
                        <Skeleton className="h-4 w-40" />
                      </div>
                    )}

                    {scheduleError && (
                      <div className="p-2 border border-red-200 bg-red-50 text-red-700 text-xs font-light tracking-wider">
                        {scheduleError}
                      </div>
                    )}

                    {scheduleSuccess && (
                      <div className="p-2 border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-light tracking-wider">
                        {scheduleSuccess}
                      </div>
                    )}

                    {scheduleInfo ? (
                      <div className="space-y-4">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground font-light tracking-wider uppercase">Status</span>
                            <span className={cn('text-xs font-normal tracking-wider', scheduleInfo.is_active ? 'text-emerald-600' : 'text-muted-foreground')}>
                              {scheduleInfo.is_active ? 'Active' : 'Paused'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground font-light tracking-wider uppercase">Schedule</span>
                            <span className="text-xs font-light tracking-wider">
                              {scheduleInfo.cron_expression ? cronToHuman(scheduleInfo.cron_expression) : 'Not set'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground font-light tracking-wider uppercase">Timezone</span>
                            <span className="text-xs font-light tracking-wider">{scheduleInfo.timezone ?? 'N/A'}</span>
                          </div>
                          {scheduleInfo.next_run_time && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground font-light tracking-wider uppercase">Next Run</span>
                              <span className="text-xs font-light tracking-wider">{scheduleInfo.next_run_time}</span>
                            </div>
                          )}
                          {scheduleInfo.last_run_at && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground font-light tracking-wider uppercase">Last Run</span>
                              <span className="text-xs font-light tracking-wider">
                                {scheduleInfo.last_run_at}
                                {scheduleInfo.last_run_success !== null && (
                                  <span className={cn('ml-2', scheduleInfo.last_run_success ? 'text-emerald-600' : 'text-red-600')}>
                                    {scheduleInfo.last_run_success ? '(Success)' : '(Failed)'}
                                  </span>
                                )}
                              </span>
                            </div>
                          )}
                        </div>

                        <Separator />

                        <div className="flex gap-2">
                          <Button
                            onClick={handleToggleSchedule}
                            disabled={scheduleLoading}
                            variant={scheduleInfo.is_active ? 'outline' : 'default'}
                            className="text-xs font-normal tracking-wider uppercase px-4 shadow-none flex-1"
                          >
                            {scheduleLoading ? '...' : scheduleInfo.is_active ? 'Pause Schedule' : 'Resume Schedule'}
                          </Button>
                          <Button
                            onClick={handleTriggerNow}
                            disabled={scheduleLoading}
                            variant="outline"
                            className="text-xs font-normal tracking-wider uppercase px-4 shadow-none flex-1"
                          >
                            {scheduleLoading ? '...' : 'Trigger Now'}
                          </Button>
                        </div>

                        {/* Run history */}
                        {scheduleLogs.length > 0 && (
                          <div>
                            <h5 className="text-xs font-normal tracking-wider uppercase text-muted-foreground mb-2">Recent Runs</h5>
                            <div className="space-y-1">
                              {scheduleLogs.map((log) => (
                                <div key={log.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0 text-xs font-light">
                                  <span className="tracking-wider">{log.executed_at ?? ''}</span>
                                  <span className={cn('tracking-wider', log.success ? 'text-emerald-600' : 'text-red-600')}>
                                    {log.success ? 'Success' : 'Failed'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      !scheduleLoading && (
                        <div className="text-center py-4">
                          <p className="text-xs text-muted-foreground font-light tracking-wider mb-3">Schedule information not loaded</p>
                          <Button
                            onClick={fetchScheduleInfo}
                            variant="outline"
                            className="text-xs font-normal tracking-wider uppercase px-4 shadow-none"
                          >
                            Load Schedule
                          </Button>
                        </div>
                      )
                    )}
                  </CardContent>
                </Card>

                {/* Save Button - full width */}
                <div className="lg:col-span-2">
                  <div className="flex items-center gap-4">
                    <Button
                      onClick={saveSettings}
                      className="bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-normal tracking-wider uppercase px-8 py-2 shadow-none"
                    >
                      Save Settings
                    </Button>
                    {settingsSaved && (
                      <span className="text-xs text-emerald-600 font-light tracking-wider">
                        Settings saved successfully
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* Agent Info */}
          <div className="mt-12 border-t border-border pt-8">
            <h3 className="text-xs font-normal tracking-wider uppercase text-muted-foreground mb-4">Powering This App</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {agents.map((agent) => (
                <div
                  key={agent.id}
                  className={cn(
                    'p-3 border border-border transition-colors',
                    activeAgentId === agent.id ? 'border-primary bg-primary/5' : 'bg-card'
                  )}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className={cn('w-1.5 h-1.5 flex-shrink-0', activeAgentId === agent.id ? 'bg-primary animate-pulse' : 'bg-muted-foreground/30')} />
                    <h4 className="text-[10px] font-normal tracking-wider uppercase leading-tight">{agent.name}</h4>
                  </div>
                  <p className="text-[10px] text-muted-foreground font-light leading-relaxed">{agent.purpose}</p>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
