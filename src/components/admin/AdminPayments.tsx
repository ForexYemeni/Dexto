'use client'

import { useEffect, useState } from 'react'
import { useI18n } from '@/hooks/use-i18n'
import { motion } from 'framer-motion'
import {
  Check, X, Clock, ArrowDownToLine, ArrowUpFromLine, Loader2, Copy,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { formatCurrency, timeAgo } from '@/lib/time-utils'

export function AdminPayments() {
  const { t, locale, isRTL } = useI18n()
  const { toast } = useToast()
  const [tab, setTab] = useState<'deposits' | 'withdrawals'>('deposits')
  const [statusFilter, setStatusFilter] = useState('all')
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const fetchData = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin?section=${tab}${statusFilter !== 'all' ? `&status=${statusFilter}` : ''}`)
      const data = await res.json()
      setItems(tab === 'deposits' ? (data.deposits || []) : (data.withdrawals || []))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [tab, statusFilter])

  const handleAction = async (action: string, id: string) => {
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, [`${tab === 'deposits' ? 'depositId' : 'withdrawalId'}`]: id }),
      })
      if (res.ok) {
        const isApprove = action.includes('approve')
        const isReject = action.includes('reject')
        const msg = isApprove
          ? (locale === 'ar' ? 'تمت الموافقة بنجاح' : 'Approved successfully')
          : isReject
          ? (locale === 'ar' ? 'تم الرفض' : 'Rejected')
          : t('success')
        toast({
          variant: isApprove ? 'success' : isReject ? 'destructive' : 'default',
          title: (isApprove ? '✅ ' : isReject ? '❌ ' : '') + msg,
        })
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
      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab('deposits')}
          className={`flex-1 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 ${
            tab === 'deposits' ? 'btn-gold' : 'glass text-[#A79B83] hover:text-[#E9CE7A]'
          }`}
        >
          <ArrowDownToLine className="w-4 h-4" />
          {t('deposits')}
        </button>
        <button
          onClick={() => setTab('withdrawals')}
          className={`flex-1 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 ${
            tab === 'withdrawals' ? 'bg-gradient-to-r from-[#C97B2E] to-[#8A4B12] text-white shadow-[0_10px_28px_-12px_rgba(201,123,46,0.65)]' : 'glass text-[#A79B83] hover:text-[#E9CE7A]'
          }`}
        >
          <ArrowUpFromLine className="w-4 h-4" />
          {t('withdrawals')}
        </button>
      </div>

      {/* Status filter */}
      <div className="flex gap-2 flex-wrap">
        {['all', 'pending', 'completed', 'rejected'].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-xs ${
              statusFilter === s ? 'bg-gradient-to-r from-[#E9CE7A] to-[#B08D2E] text-[#221A08] font-semibold shadow-[0_6px_18px_-6px_rgba(212,175,55,0.65)]' : 'glass text-[#A79B83] hover:text-[#E9CE7A]'
            }`}
          >
            {s === 'all' ? t('all') : s === 'pending' ? t('pending') : s === 'completed' ? t('completed') : t('rejected')}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="lux-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D4AF37]/15 bg-[#D4AF37]/[0.04] text-[#A79B83] text-xs">
                <th className="p-3 text-start font-medium">{t('name')}</th>
                <th className="p-3 text-start font-medium">{t('network')}</th>
                <th className="p-3 text-start font-medium">{t('amount')}</th>
                {tab === 'withdrawals' && (
                  <th className="p-3 text-start font-medium">{t('withdrawalAddress')}</th>
                )}
                {tab === 'deposits' && (
                  <th className="p-3 text-start font-medium">{locale === 'ar' ? 'رقم المعاملة' : 'TX Hash'}</th>
                )}
                <th className="p-3 text-start font-medium">{t('status')}</th>
                <th className="p-3 text-end font-medium">{t('edit')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={tab === 'withdrawals' ? 6 : 6} className="p-8 text-center text-white/40">Loading...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={tab === 'withdrawals' ? 6 : 6} className="p-8 text-center text-white/40">{t('noData')}</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="border-b border-white/5 hover:bg-[#D4AF37]/[0.05]">
                    <td className="p-3">
                      <p className="text-xs font-medium text-white">{item.userName}</p>
                      <p className="text-[10px] text-white/40">{item.userEmail}</p>
                    </td>
                    <td className="p-3"><span className="text-xs text-white">{item.network}</span></td>
                    <td className="p-3">
                      <p className="text-xs font-bold text-white tabular-nums">{formatCurrency(item.amount, locale)}</p>
                      {tab === 'withdrawals' && item.fee > 0 && (
                        <p className="text-[10px] text-white/40">{locale === 'ar' ? 'صافي' : 'Net'}: {formatCurrency(item.netAmount, locale)}</p>
                      )}
                    </td>
                    {tab === 'withdrawals' ? (
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <code className="text-[10px] text-white/70 font-mono truncate max-w-[120px]" title={item.walletAddress}>
                            {item.walletAddress.slice(0, 8)}...{item.walletAddress.slice(-6)}
                          </code>
                          <button
                            onClick={() => {
                              navigator.clipboard?.writeText(item.walletAddress)
                              toast({ variant: 'success', title: '✅ ' + t('copied') })
                            }}
                            className="shrink-0 p-1 rounded glass hover:bg-white/10 transition-colors"
                            title={t('copyAddress')}
                          >
                            <Copy className="w-3 h-3 text-white/60" />
                          </button>
                        </div>
                      </td>
                    ) : (
                      <td className="p-3">
                        {item.txHash ? (
                          <div className="flex items-center gap-1.5">
                            <code className="text-[10px] text-white/70 font-mono truncate max-w-[120px]" title={item.txHash}>
                              {item.txHash.slice(0, 8)}...{item.txHash.slice(-6)}
                            </code>
                            <button
                              onClick={() => {
                                navigator.clipboard?.writeText(item.txHash)
                                toast({ variant: 'success', title: '✅ ' + t('copied') })
                              }}
                              className="shrink-0 p-1 rounded glass hover:bg-white/10 transition-colors"
                              title={t('copyAddress')}
                            >
                              <Copy className="w-3 h-3 text-white/60" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-white/30">—</span>
                        )}
                      </td>
                    )}
                    <td className="p-3">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                        item.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                        item.status === 'pending' ? 'bg-amber-500/20 text-amber-400' :
                        item.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                        'bg-blue-500/20 text-blue-400'
                      }`}>
                        {item.status === 'completed' ? t('completed') : item.status === 'pending' ? t('pending') : item.status === 'rejected' ? t('rejected') : item.status}
                      </span>
                    </td>
                    <td className="p-3">
                      {item.status === 'pending' ? (
                        <div className="flex gap-1 justify-end">
                          <button
                            onClick={() => handleAction(tab === 'deposits' ? 'approve_deposit' : 'approve_withdrawal', item.id)}
                            className="p-1.5 rounded-lg glass hover:bg-green-500/20"
                            title={t('approve')}
                          >
                            <Check className="w-3.5 h-3.5 text-green-400" />
                          </button>
                          <button
                            onClick={() => handleAction(tab === 'deposits' ? 'reject_deposit' : 'reject_withdrawal', item.id)}
                            className="p-1.5 rounded-lg glass hover:bg-red-500/20"
                            title={t('reject')}
                          >
                            <X className="w-3.5 h-3.5 text-red-400" />
                          </button>
                        </div>
                      ) : (
                        <p className="text-[10px] text-white/40 text-end">{timeAgo(item.createdAt, locale)}</p>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
