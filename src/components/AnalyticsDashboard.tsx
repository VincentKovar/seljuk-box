import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, RefreshCw } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { fetchAnalyticsEvents, timestampToDate } from '../lib/storage';
import {
  formatDuration,
  type AnalyticsEvent,
  type Chapter,
  type UserProgress,
} from '../types/puzzle';

interface AnalyticsDashboardProps {
  chapters: Chapter[];
  user: User | null;
  isAdmin: boolean;
  progressMap: Record<string, UserProgress>;
  onSignIn: () => void;
}

export function AnalyticsDashboard({
  chapters,
  user,
  isAdmin,
  progressMap,
  onSignIn,
}: AnalyticsDashboardProps) {
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chapterFilter, setChapterFilter] = useState<string>('all');

  const loadEvents = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAnalyticsEvents(isAdmin, user.uid);
      setEvents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics events.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, isAdmin]);

  const chapterMap = useMemo(() => {
    const map: Record<string, Chapter> = {};
    chapters.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [chapters]);

  const filteredEvents = useMemo(() => {
    if (chapterFilter === 'all') return events;
    return events.filter((e) => e.chapterId === chapterFilter);
  }, [events, chapterFilter]);

  const metrics = useMemo(() => {
    const starts = filteredEvents.filter((e) => e.eventType === 'chapter_started').length;
    const completions = filteredEvents.filter((e) => e.eventType === 'chapter_completed');
    const completionCount = completions.length;
    const completionRate = starts > 0 ? Math.min(100, Math.round((completionCount / starts) * 100)) : completionCount > 0 ? 100 : 0;
    const avgTime =
      completionCount > 0
        ? completions.reduce((acc, e) => acc + (e.durationSec || 0), 0) / completionCount
        : 0;
    const avgMoves =
      completionCount > 0
        ? Math.round(completions.reduce((acc, e) => acc + (e.moves || 0), 0) / completionCount)
        : 0;
    const hintCount = filteredEvents.filter((e) => e.eventType === 'hint_used').length;
    const autoSolveCount = filteredEvents.filter((e) => e.eventType === 'auto_solve_used').length;

    return { starts, completionCount, completionRate, avgTime, avgMoves, hintCount, autoSolveCount };
  }, [filteredEvents]);

  const perChapterChart = useMemo(() => {
    return chapters.map((ch) => {
      const chEvents = events.filter((e) => e.chapterId === ch.id);
      const starts = chEvents.filter((e) => e.eventType === 'chapter_started').length;
      const completions = chEvents.filter((e) => e.eventType === 'chapter_completed').length;
      const rate = starts > 0 ? Math.min(100, Math.round((completions / starts) * 100)) : completions > 0 ? 100 : 0;
      return {
        name: `Ch ${ch.order}`,
        title: ch.title,
        starts,
        completions,
        rate,
      };
    });
  }, [chapters, events]);

  const trendChart = useMemo(() => {
    const buckets: Record<string, { date: string; starts: number; completions: number }> = {};
    filteredEvents.forEach((ev) => {
      const d = timestampToDate(ev.createdAt);
      if (!d) return;
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      if (!buckets[key]) buckets[key] = { date: key, starts: 0, completions: 0 };
      if (ev.eventType === 'chapter_started') buckets[key].starts += 1;
      if (ev.eventType === 'chapter_completed') buckets[key].completions += 1;
    });
    return Object.values(buckets).slice(-14);
  }, [filteredEvents]);

  const exportCsv = () => {
    soundEngine.playUiTap(760);
    const header = ['EventID', 'Timestamp', 'Chapter', 'EventType', 'Moves', 'DurationSec', 'HintsUsed', 'AutoSolved'];
    const rows = filteredEvents.map((ev) => {
      const d = timestampToDate(ev.createdAt);
      const chTitle = chapterMap[ev.chapterId]?.title || ev.chapterId;
      return [
        ev.id || '',
        d ? d.toISOString() : '',
        `"${chTitle.replace(/"/g, '""')}"`,
        ev.eventType,
        ev.moves,
        ev.durationSec,
        ev.hintsUsed,
        ev.autoSolved ? 'true' : 'false',
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `isfahan-lockbox-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user) {
    const localCompleted = Object.values(progressMap).filter((p) => p.status === 'completed').length;
    return (
      <div className="h-full overflow-y-auto bg-[#0d0a07] px-4 pt-24 pb-16 flex items-start justify-center">
        <div className="max-w-lg w-full rounded-xl bg-[#16110c] border border-[#d4a656]/30 p-8 text-center">
          <p className="text-xs text-[#d4a656] mb-2">Puzzle Analytics</p>
          <h1 className="font-display text-2xl font-semibold text-[#f5ede0] mb-3">
            Sign In to View Analytics
          </h1>
          <p className="text-sm text-[#b9a88e] leading-relaxed mb-4">
            You have completed <strong className="font-mono-tabular text-[#ecc77d]">{localCompleted}</strong> chapter{localCompleted === 1 ? '' : 's'} on this device. Sign in to record and inspect live analytics across chapters.
          </p>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiTap(680);
              onSignIn();
            }}
            className="px-5 py-2.5 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-sm font-semibold transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-[#0d0a07] px-4 sm:px-8 pt-20 pb-16">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#d4a656]/18">
          <div>
            <p className="text-xs text-[#d4a656] mb-1.5">
              {isAdmin ? 'Global Backend Analytics' : 'Your Personal Progress Log'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#f5ede0] tracking-wide">
              Completion &amp; Progression Analytics
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by chapter"
              value={chapterFilter}
              onChange={(e) => setChapterFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#15100b] border border-[#d4a656]/30 text-xs text-[#f5ede0]"
            >
              <option value="all">All Chapters</option>
              {chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  Ch {ch.order}: {ch.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTap(640);
                loadEvents();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#d4a656]/30 text-xs text-[#f5ede0] hover:bg-white/5 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={filteredEvents.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#d4a656] hover:bg-[#ecc77d] text-[#140e07] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-45"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-lg bg-[#211110] border border-red-500/40 text-sm text-red-200">
            {error}
          </div>
        )}

        {/* 4-Column KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Chapter Starts', value: String(metrics.starts), sub: 'Tracked sessions' },
            { label: 'Completions', value: String(metrics.completionCount), sub: `${metrics.autoSolveCount} auto-solved` },
            { label: 'Completion Rate', value: `${metrics.completionRate}%`, sub: `${metrics.hintCount} hint views` },
            { label: 'Avg. Solve Time', value: formatDuration(metrics.avgTime), sub: `${metrics.avgMoves} avg moves` },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl bg-[#15100b] border border-[#d4a656]/18 p-5"
            >
              <div className="text-xs text-[#8b7b65] mb-1.5">{kpi.label}</div>
              <div className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#f5ede0]">
                {kpi.value}
              </div>
              <div className="text-xs text-[#b9a88e] mt-1">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl bg-[#15100b] border border-[#d4a656]/18 p-5">
            <div className="mb-4">
              <h2 className="font-display text-base font-semibold text-[#f5ede0]">
                Starts vs Completions by Chapter
              </h2>
              <p className="text-xs text-[#8b7b65]">Multi-chapter progression funnel</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={perChapterChart}>
                  <CartesianGrid stroke="rgba(212,166,86,0.12)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#8b7b65" tick={{ fontSize: 12 }} />
                  <YAxis stroke="#8b7b65" tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#16110c',
                      border: '1px solid rgba(212,166,86,0.4)',
                      borderRadius: 8,
                      color: '#f5ede0',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="starts" name="Starts" fill="#6b5030" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completions" name="Completions" fill="#d4a656" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl bg-[#15100b] border border-[#d4a656]/18 p-5">
            <div className="mb-4">
              <h2 className="font-display text-base font-semibold text-[#f5ede0]">
                Daily Puzzle Activity
              </h2>
              <p className="text-xs text-[#8b7b65]">Recent session starts and unlocks</p>
            </div>
            <div className="h-64 w-full">
              {trendChart.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-[#8b7b65]">
                  Complete a chapter while signed in to populate daily activity.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendChart}>
                    <CartesianGrid stroke="rgba(212,166,86,0.12)" strokeDasharray="3 3" />
                    <XAxis dataKey="date" stroke="#8b7b65" tick={{ fontSize: 12 }} />
                    <YAxis stroke="#8b7b65" tick={{ fontSize: 12 }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#16110c',
                        border: '1px solid rgba(212,166,86,0.4)',
                        borderRadius: 8,
                        color: '#f5ede0',
                        fontSize: 12,
                      }}
                    />
                    <Line type="monotone" dataKey="starts" name="Starts" stroke="#8b7b65" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="completions" name="Completions" stroke="#d4a656" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Recent Activity Table */}
        <div className="rounded-xl bg-[#15100b] border border-[#d4a656]/18 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#d4a656]/15 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#f5ede0]">
              Recent Events ({filteredEvents.length})
            </h2>
            {loading && <span className="text-xs text-[#8b7b65]">Loading...</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-[#8b7b65] border-b border-white/5">
                <tr>
                  <th className="py-3 px-5 font-medium">Chapter</th>
                  <th className="py-3 px-4 font-medium">Event</th>
                  <th className="py-3 px-4 font-medium text-right">Moves</th>
                  <th className="py-3 px-4 font-medium text-right">Time</th>
                  <th className="py-3 px-4 font-medium text-right">Hints</th>
                  <th className="py-3 px-5 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#8b7b65]">
                      No recorded events yet. Play or solve a chapter while signed in to begin collecting analytics.
                    </td>
                  </tr>
                ) : (
                  filteredEvents.slice(0, 40).map((ev) => {
                    const dt = timestampToDate(ev.createdAt);
                    return (
                      <tr key={ev.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-5 text-[#f5ede0]">
                          {chapterMap[ev.chapterId]?.title || ev.chapterId}
                        </td>
                        <td className="py-3 px-4 text-[#b9a88e]">
                          {ev.eventType.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-[#f5ede0]">
                          {ev.moves}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-[#f5ede0]">
                          {formatDuration(ev.durationSec)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-[#b9a88e]">
                          {ev.hintsUsed}
                        </td>
                        <td className="py-3 px-5 text-right font-mono-tabular text-[#8b7b65] whitespace-nowrap">
                          {dt ? dt.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
