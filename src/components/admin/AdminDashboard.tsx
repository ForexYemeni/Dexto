'use client'

import { useEffect, useState } from 'react'
import { useI18n } from '@/hooks/use-i18n'
import { motion } from 'framer-motion'
import {
  Users, UserCheck, DollarSign, TrendingUp, Pickaxe, Clock,
  ArrowDownToLine, ArrowUpFromLine,
} from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts'
import { formatCurrency, timeAgo } from '@/lib/time-utils'

interface AdminData {
  totalUsers: number
  activeUsers: number
  totalDeposits: number
  completedDeposits: number
  totalWithdrawals: number
  completedWithdrawals: number
  pendingDeposits: number
  pendingWithdrawals: number
  totalProfitPaid: number
  totalMiningSessions: number
  activeMiningSessions: number
  recentDeposits: any[]
  recentWithdrawals: any[]
  chartData: { deposits: any[]; withdrawals: any[] }
}

export function AdminDashboard() {
  const { t, locale } = useI18n()
  const [data, setData] = useState<AdminData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/admin?section=dashboard')
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false))
  }, [])

  if (loading || !data) {
    return <div className="h-96 lux-card premium-card rounded-2xl animate-pulse" />
  }

  const stats = [
    { label: t('totalUsers'), value: data.totalUsers, sublabel: `${data.activeUsers} ${t('active')}`, icon: <Users className="w-5 h-5" />, color: 'from-[#D4AF37] to-[#A97E22]', textColor: 'text-[#E9CE7A]' },
    { label: t('totalDeposits'), value: formatCurrency(data.completedDeposits, locale), sublabel: `${data.pendingDeposits} ${t('pending')}`, icon: <ArrowDownToLine className="w-5 h-5" />, color: 'from-green-500 to-green-600', textColor: 'text-green-400' },
    { label: t('totalWithdrawals'), value: formatCurrency(data.completedWithdrawals, locale), sublabel: `${data.pendingWithdrawals} ${t('pending')}`, icon: <ArrowUpFromLine className="w-5 h-5" />, color: 'from-[#C97B2E] to-[#8A4B12]', textColor: 'text-amber-400' },
    { label: t('totalProfits'), value: formatCurrency(data.totalProfitPaid, locale), sublabel: `${data.activeMiningSessions} ${t('activeMining')}`, icon: <TrendingUp className="w-5 h-5" />, color: 'from-[#E9CE7A] to-[#B08D2E]', textColor: 'text-[#E9CE7A]' },
  ]

  return (
    <div className="space-y-4">
      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            className="lux-card premium-card rounded-2xl p-4 relative overflow-hidden"
          >
            <div className={`absolute -top-6 -right-6 w-20 h-20 bg-gradient-to-br ${stat.color} opacity-20 rounded-full blur-2xl`} />
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-[#D4AF37]/40 to-transparent" />
            <div className="mb-3 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[#F3E29F] via-[#D4AF37] to-[#8A641B] glow-gold ring-1 ring-white/25 text-[#221A08]">{stat.icon}</div>
            <p className="text-[10px] uppercase tracking-wider text-[#A79B83] mb-1">{stat.label}</p>
            <p className="text-xl font-extrabold tabular-nums text-shine-gold">{stat.value}</p>
            <p className="text-[10px] text-white/40 mt-1">{stat.sublabel}</p>
          </motion.div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-4">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="lux-card premium-card rounded-2xl p-6"
        >
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <ArrowDownToLine className="w-4 h-4 text-[#E9CE7A]" />
            {t('totalDeposits')} ({locale === 'ar' ? '7 أيام' : '7 days'})
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.chartData.deposits}>
                <defs>
                  <linearGradient id="depositGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#D4AF37" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#D4AF37" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(212,175,55,0.08)" />
                <XAxis dataKey="date" stroke="rgba(212,175,55,0.35)" fontSize={10} tickFormatter={(v) => v.split('-').slice(1).join('/')} />
                <YAxis stroke="rgba(212,175,55,0.35)" fontSize={10} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(16,13,8,0.97)",
                    border: "1px solid rgba(212,175,55,0.35)",
                    borderRadius: '12px',
                    color: "#F4EDDD",
                  }}
                  formatter={(v: number) => [`${formatCurrency(v, locale)} USDT`, t('deposit')]}
                />
                <Area type="monotone" dataKey="amount" stroke="#E9CE7A" strokeWidth={2} fill="url(#depositGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="lux-card premium-card rounded-2xl p-6"
        >
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <ArrowUpFromLine className="w-4 h-4 text-orange-400" />
            {t('totalWithdrawals')} ({locale === 'ar' ? '7 أيام' : '7 days'})
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.chartData.withdrawals}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(212,175,55,0.08)" />
                <XAxis dataKey="date" stroke="rgba(212,175,55,0.35)" fontSize={10} tickFormatter={(v) => v.split('-').slice(1).join('/')} />
                <YAxis stroke="rgba(212,175,55,0.35)" fontSize={10} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(16,13,8,0.97)",
                    border: "1px solid rgba(212,175,55,0.35)",
                    borderRadius: '12px',
                    color: "#F4EDDD",
                  }}
                  formatter={(v: number) => [`${formatCurrency(v, locale)} USDT`, t('withdrawal')]}
                />
                <Bar dataKey="amount" fill="#A97E22" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Recent activity */}
      <div className="grid lg:grid-cols-2 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lux-card premium-card rounded-2xl p-6"
        >
          <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-400" />
            {locale === 'ar' ? 'آخر الإيداعات' : 'Recent Deposits'}
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto custom-scroll">
            {data.recentDeposits.map((d) => (
              <div key={d.id} className="flex items-center justify-between py-2 px-2 -mx-2 rounded-lg border-b border-white/5 last:border-0 hover:bg-[#D4AF37]/[0.05] transition-colors">
                <div>
                  <p className="text-xs font-medium text-white">{d.userName}</p>
                  <p className="text-[10px] text-white/40">{d.network} • {timeAgo(d.createdAt, locale)}</p>
                </div>
                <div className="text-end">
                  <p className="text-sm font-bold text-green-400">+{formatCurrency(d.amount, locale)}</p>
                  <p className="text-[10px] text-white/40">{d.status}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lux-card premium-card rounded-2xl p-6"
        >
          <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-purple-400" />
            {locale === 'ar' ? 'آخر السحوبات' : 'Recent Withdrawals'}
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto custom-scroll">
            {data.recentWithdrawals.map((w) => (
              <div key={w.id} className="flex items-center justify-between py-2 px-2 -mx-2 rounded-lg border-b border-white/5 last:border-0 hover:bg-[#D4AF37]/[0.05] transition-colors">
                <div>
                  <p className="text-xs font-medium text-white">{w.userName}</p>
                  <p className="text-[10px] text-white/40">{w.network} • {timeAgo(w.createdAt, locale)}</p>
                </div>
                <div className="text-end">
                  <p className="text-sm font-bold text-orange-400">-{formatCurrency(w.amount, locale)}</p>
                  <p className="text-[10px] text-white/40">{w.status}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
