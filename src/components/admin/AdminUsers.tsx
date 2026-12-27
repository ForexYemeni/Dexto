'use client'

import { useEffect, useState } from 'react'
import { useI18n } from '@/hooks/use-i18n'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Users, Ban, Check, Trash2, Edit, X, Loader2, UserPlus,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { formatCurrency, timeAgo } from '@/lib/time-utils'

export function AdminUsers() {
  const { t, locale, isRTL } = useI18n()
  const { toast } = useToast()
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [editingUser, setEditingUser] = useState<any | null>(null)
  const [adjustingBalance, setAdjustingBalance] = useState<any | null>(null)
  const [adjustAmount, setAdjustAmount] = useState(0)
  const [adjustReason, setAdjustReason] = useState('')
  const [deletingUser, setDeletingUser] = useState<any | null>(null)

  const fetchData = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.set('search', search)
      if (statusFilter !== 'all') params.set('status', statusFilter)
      const res = await fetch(`/api/admin?section=users&${params}`)
      const data = await res.json()
      setUsers(data.users || [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [search, statusFilter])

  const handleAction = async (action: string, userId: string) => {
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, userId }),
      })
      if (res.ok) {
        const msgs: Record<string, { ar: string; en: string; variant: string }> = {
          suspend_user: { ar: 'تم إيقاف المستخدم', en: 'User suspended', variant: 'warning' },
          activate_user: { ar: 'تم تفعيل المستخدم', en: 'User activated', variant: 'success' },
          delete_user: { ar: 'تم حذف المستخدم', en: 'User deleted', variant: 'destructive' },
        }
        const msg = msgs[action]
        toast({
          variant: (msg?.variant as any) || 'success',
          title: (action === 'delete_user' ? '🗑️ ' : '✅ ') + (msg ? (locale === 'ar' ? msg.ar : msg.en) : t('success')),
        })
        fetchData()
      } else {
        toast({ variant: 'destructive', title: '❌ ' + t('error') })
      }
    } catch {
      toast({ variant: 'destructive', title: '❌ ' + t('error') })
    }
  }

  const confirmDelete = async () => {
    if (!deletingUser) return
    await handleAction('delete_user', deletingUser.id)
    setDeletingUser(null)
  }

  const handleAdjustBalance = async () => {
    if (!adjustingBalance) return
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'adjust_balance',
          userId: adjustingBalance.id,
          amount: adjustAmount,
          reason: adjustReason,
        }),
      })
      if (res.ok) {
        toast({
          variant: 'success',
          title: '✅ ' + (locale === 'ar' ? 'تم تحديث الرصيد بنجاح' : 'Balance updated successfully'),
          description: `${adjustAmount > 0 ? '+' : ''}${adjustAmount} USDT`,
        })
        setAdjustingBalance(null)
        setAdjustAmount(0)
        setAdjustReason('')
        fetchData()
      } else {
        toast({ variant: 'destructive', title: '❌ ' + t('error') })
      }
    } catch {
      toast({ variant: 'destructive', title: '❌ ' + t('error') })
    }
  }

  return (
    <div className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Search & filters */}
      <div className="lux-card premium-card rounded-2xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 -translate-y-1/2 left-3 w-4 h-4 text-[#D4AF37]/60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === 'ar' ? 'بحث بالاسم أو البريد...' : 'Search by name or email...'}
            className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15"
        >
          <option value="all" className="bg-slate-900">{t('all')}</option>
          <option value="active" className="bg-slate-900">{t('active')}</option>
          <option value="suspended" className="bg-slate-900">{locale === 'ar' ? 'موقوف' : 'Suspended'}</option>
        </select>
      </div>

      {/* Users table */}
      <div className="lux-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D4AF37]/15 bg-[#D4AF37]/[0.04] text-[#A79B83] text-xs">
                <th className="p-3 text-start font-medium">{t('name')}</th>
                <th className="p-3 text-start font-medium hidden md:table-cell">{t('balance')}</th>
                <th className="p-3 text-start font-medium hidden lg:table-cell">{t('totalInvestment')}</th>
                <th className="p-3 text-start font-medium">{t('status')}</th>
                <th className="p-3 text-end font-medium">{t('edit')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="p-8 text-center text-white/40">Loading...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-white/40">{t('noData')}</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="border-b border-white/5 hover:bg-[#D4AF37]/[0.05]">
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#E9CE7A] to-[#A97E22] flex items-center justify-center text-white text-xs font-bold">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-xs font-medium text-white">{u.name}</p>
                          <p className="text-[10px] text-white/40 font-mono">{u.phone ? `+${u.phone}` : (u.email || '—')}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 hidden md:table-cell">
                      <p className="text-xs text-white tabular-nums">{formatCurrency(u.balance, locale)}</p>
                    </td>
                    <td className="p-3 hidden lg:table-cell">
                      <p className="text-xs text-white tabular-nums">{formatCurrency(u.totalInvested, locale)}</p>
                    </td>
                    <td className="p-3">
                      <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                        u.status === 'active' ? 'bg-green-500/15 text-green-300 ring-1 ring-green-400/30' :
                        u.status === 'suspended' ? 'bg-red-500/15 text-red-300 ring-1 ring-red-400/30' :
                        'bg-white/10 text-white/60 ring-1 ring-white/15'
                      }`}>
                        {u.status === 'active' ? t('active') : u.status === 'suspended' ? (locale === 'ar' ? 'موقوف' : 'Suspended') : u.status}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex gap-1 justify-end">
                        <button
                          onClick={() => setAdjustingBalance(u)}
                          className="p-1.5 rounded-lg glass hover:bg-blue-500/20 transition-colors"
                          title={t('editBalance')}
                        >
                          <Edit className="w-3.5 h-3.5 text-blue-400" />
                        </button>
                        {u.status === 'active' ? (
                          <button
                            onClick={() => handleAction('suspend_user', u.id)}
                            className="p-1.5 rounded-lg glass hover:bg-red-500/20 transition-colors"
                            title={t('suspendUser')}
                          >
                            <Ban className="w-3.5 h-3.5 text-red-400" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleAction('activate_user', u.id)}
                            className="p-1.5 rounded-lg glass hover:bg-green-500/20 transition-colors"
                            title={t('activateUser')}
                          >
                            <Check className="w-3.5 h-3.5 text-green-400" />
                          </button>
                        )}
                        <button
                          onClick={() => setDeletingUser(u)}
                          className="p-1.5 rounded-lg glass hover:bg-red-500/20 transition-colors"
                          title={t('deleteUser')}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-400" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust balance modal */}
      <AnimatePresence>
        {adjustingBalance && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAdjustingBalance(null)}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              onClick={(e) => e.stopPropagation()}
              className="lux-card rounded-2xl p-6 w-full max-w-md"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">{t('editBalance')}</h3>
                <button onClick={() => setAdjustingBalance(null)} className="text-white/60 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-4">
                <div className="glass rounded-xl p-3">
                  <p className="text-xs text-white/40">{locale === 'ar' ? 'المستخدم' : 'User'}</p>
                  <p className="text-sm font-medium text-white">{adjustingBalance.name}</p>
                  <p className="text-xs text-white/40">{locale === 'ar' ? 'الرصيد الحالي' : 'Current Balance'}: {formatCurrency(adjustingBalance.balance, locale)} USDT</p>
                </div>
                <div>
                  <label className="text-xs text-white/60 mb-1.5 block">
                    {locale === 'ar' ? 'المبلغ (موجب للإضافة، سالب للخصم)' : 'Amount (positive to add, negative to subtract)'}
                  </label>
                  <input
                    type="number"
                    value={adjustAmount || ''}
                    onChange={(e) => setAdjustAmount(Number(e.target.value))}
                    className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-3 px-4 text-white text-lg font-bold focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15"
                  />
                </div>
                <div>
                  <label className="text-xs text-white/60 mb-1.5 block">{locale === 'ar' ? 'السبب' : 'Reason'}</label>
                  <input
                    type="text"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-3 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15"
                  />
                </div>
                <button
                  onClick={handleAdjustBalance}
                  className="w-full py-3 rounded-xl btn-gold text-white font-semibold hover:scale-[1.02] transition-transform"
                >
                  {t('save')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* Delete confirmation card */}
        <AnimatePresence>
          {deletingUser && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeletingUser(null)}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 20 }}
                onClick={(e) => e.stopPropagation()}
                className="lux-card rounded-3xl p-6 w-full max-w-md border border-red-500/30"
              >
                {/* Warning icon */}
                <div className="flex justify-center mb-4">
                  <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center">
                    <Trash2 className="w-8 h-8 text-red-400" />
                  </div>
                </div>

                <h3 className="text-lg font-bold text-white text-center mb-2">
                  {locale === 'ar' ? 'تأكيد حذف المستخدم' : 'Confirm User Deletion'}
                </h3>
                <p className="text-xs text-white/50 text-center mb-4">
                  {locale === 'ar'
                    ? 'هذا الإجراء لا يمكن التراجع عنه. سيتم حذف المستخدم وجميع بياناته نهائياً.'
                    : 'This action cannot be undone. The user and all their data will be permanently deleted.'}
                </p>

                {/* User info card */}
                <div className="glass rounded-xl p-3 mb-5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#E9CE7A] to-[#A97E22] flex items-center justify-center text-white text-sm font-bold">
                    {deletingUser.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{deletingUser.name}</p>
                    <p className="text-[10px] text-white/40 truncate font-mono">
                      {deletingUser.phone ? `+${deletingUser.phone}` : (deletingUser.email || '—')}
                    </p>
                  </div>
                  <div className="text-end">
                    <p className="text-[10px] text-white/40">{t('balance')}</p>
                    <p className="text-xs font-bold text-white">{formatCurrency(deletingUser.balance, locale)}</p>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex gap-2">
                  <button
                    onClick={() => setDeletingUser(null)}
                    className="flex-1 py-3 rounded-xl glass text-white text-sm font-medium hover:bg-white/10 transition-colors"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    onClick={confirmDelete}
                    className="flex-1 py-3 rounded-xl bg-gradient-to-r from-red-500 to-red-600 text-white text-sm font-semibold hover:scale-[1.02] transition-transform flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    {locale === 'ar' ? 'نعم، احذف' : 'Yes, Delete'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </AnimatePresence>
    </div>
  )
}


