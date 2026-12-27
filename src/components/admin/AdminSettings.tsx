'use client'

import { useEffect, useState } from 'react'
import { useI18n } from '@/hooks/use-i18n'
import { motion } from 'framer-motion'
import { Settings as SettingsIcon, Save, Loader2, ShieldAlert, KeyRound, Mail, Users, ShieldCheck, Clock } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useAuthStore, useUIStore } from '@/lib/store'

export function AdminSettings() {
  const { t, locale, isRTL } = useI18n()
  const { toast } = useToast()
  const [settings, setSettings] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Admin credentials state (phone-based authentication)
  const [credForm, setCredForm] = useState({
    currentPassword: '',
    newPhone: '',
    newPassword: '',
  })
  const [savingCred, setSavingCred] = useState(false)

  useEffect(() => {
    fetch('/api/admin?section=settings')
      .then((r) => r.json())
      .then((data) => setSettings(data.settings))
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_settings', settings }),
      })
      if (res.ok) {
        toast({ variant: 'success', title: '✅ ' + t('settingsSaved') })
      }
    } catch {
      toast({ variant: 'destructive', title: '❌ ' + t('error') })
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateCredentials = async () => {
    if (!credForm.currentPassword) {
      toast({
        variant: 'destructive',
        title: t('error'),
        description: locale === 'ar' ? 'يرجى إدخال كلمة المرور الحالية' : 'Please enter current password',
      })
      return
    }
    if (!credForm.newPhone && !credForm.newPassword) {
      toast({
        variant: 'destructive',
        title: t('error'),
        description: locale === 'ar' ? 'يرجى إدخال رقم جديد أو كلمة مرور جديدة' : 'Please enter new phone or new password',
      })
      return
    }

    setSavingCred(true)
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_admin_credentials',
          currentPassword: credForm.currentPassword,
          newPhone: credForm.newPhone,
          newPassword: credForm.newPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        const errMap: Record<string, string> = {
          current_password_wrong: locale === 'ar' ? 'كلمة المرور الحالية غير صحيحة' : 'Current password is incorrect',
          current_password_required: locale === 'ar' ? 'كلمة المرور الحالية مطلوبة' : 'Current password is required',
          phone_already_used: locale === 'ar' ? 'رقم الهاتف مستخدم بالفعل' : 'Phone number already in use',
          invalid_phone: locale === 'ar' ? 'رقم الهاتف غير صالح' : 'Invalid phone number',
          password_too_short: locale === 'ar' ? 'كلمة المرور قصيرة جداً (6 أحرف على الأقل)' : 'Password too short (min 6 chars)',
          no_changes: locale === 'ar' ? 'لا توجد تغييرات' : 'No changes to apply',
        }
        toast({
          variant: 'destructive',
          title: t('error'),
          description: errMap[data.error] || t('error'),
        })
        return
      }

      toast({
        title: locale === 'ar' ? 'تم تحديث البيانات بنجاح' : 'Credentials updated successfully',
        description: locale === 'ar' ? 'يرجى تسجيل الدخول مجدداً بالبيانات الجديدة' : 'Please login again with new credentials',
      })

      // Logout and redirect to login
      setTimeout(() => {
        useAuthStore.getState().logout()
        useUIStore.getState().setView('login')
        window.location.reload()
      }, 2000)
    } catch {
      toast({ variant: 'destructive', title: t('error') })
    } finally {
      setSavingCred(false)
    }
  }

  if (loading || !settings) {
    return <div className="h-96 lux-card premium-card rounded-2xl animate-pulse" />
  }

  const update = (key: string, value: any) => {
    setSettings({ ...settings, [key]: value })
  }

  return (
    <div className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-blue-400" />
          {t('platformSettings')}
        </h2>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 rounded-xl btn-gold text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {t('saveSettings')}
        </button>
      </div>

      {/* Branding */}
      <SettingsSection title={t('branding')}>
        <SettingField label={`${t('platformName')} (EN)`} value={settings.platformName} onChange={(v) => update('platformName', v)} />
        <SettingField label={`${t('platformName')} (AR)`} value={settings.platformNameAr} onChange={(v) => update('platformNameAr', v)} />
        <div className="grid grid-cols-2 gap-3">
          <SettingField label={t('primaryColor')} type="color" value={settings.primaryColor} onChange={(v) => update('primaryColor', v)} />
          <SettingField label={t('accentColor')} type="color" value={settings.accentColor} onChange={(v) => update('accentColor', v)} />
        </div>
        <div>
          <label className="text-xs text-white/60 mb-1.5 block">{t('defaultLanguage')}</label>
          <select
            value={settings.defaultLanguage}
            onChange={(e) => update('defaultLanguage', e.target.value)}
            className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm"
          >
            <option value="ar" className="bg-slate-900">العربية</option>
            <option value="en" className="bg-slate-900">English</option>
          </select>
        </div>
      </SettingsSection>

      {/* Mining settings */}
      <SettingsSection title={t('miningSettings')}>
        <SettingField label={`${t('duration')} (${t('hours')})`} type="number" value={settings.globalMiningDuration.toString()} onChange={(v) => update('globalMiningDuration', Number(v))} />
        <SettingField label={`${t('dailyProfitRate')} (default %)`} type="number" value={(settings.globalMiningProfitRate * 100).toString()} onChange={(v) => update('globalMiningProfitRate', Number(v) / 100)} />
        <div>
          <label className="text-xs text-white/60 mb-1.5 block">
            {locale === 'ar' ? 'وقت بداية التعدين (توقيت مكة)' : 'Mining Start Time (Mecca time)'}
          </label>
          <div className="flex gap-2">
            <select
              value={settings.miningStartTime ? settings.miningStartTime.split(':')[0] : ''}
              onChange={(e) => {
                const hours = e.target.value
                const mins = settings.miningStartTime ? settings.miningStartTime.split(':')[1] || '00' : '00'
                update('miningStartTime', hours ? `${hours}:${mins}` : '')
              }}
              className="bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15"
            >
              <option value="" className="bg-slate-900">{locale === 'ar' ? 'فوري (بدون انتظار)' : 'Immediate (no wait)'}</option>
              {Array.from({ length: 24 }, (_, i) => (
                <option key={i} value={i.toString().padStart(2, '0')} className="bg-slate-900">
                  {i.toString().padStart(2, '0')}:00
                </option>
              ))}
            </select>
            <select
              value={settings.miningStartTime ? settings.miningStartTime.split(':')[1] || '00' : '00'}
              onChange={(e) => {
                const hours = settings.miningStartTime ? settings.miningStartTime.split(':')[0] || '00' : '00'
                update('miningStartTime', `${hours}:${e.target.value}`)
              }}
              disabled={!settings.miningStartTime}
              className="bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15 disabled:opacity-30"
            >
              {['00', '15', '30', '45'].map((m) => (
                <option key={m} value={m} className="bg-slate-900">{m}</option>
              ))}
            </select>
          </div>
          <p className="text-[10px] text-white/40 mt-1">
            {locale === 'ar'
              ? `الوقت الحالي: ${settings.miningStartTime || 'فوري'} | مثال: 00:00 = منتصف الليل، 12:00 = ظهراً`
              : `Current: ${settings.miningStartTime || 'immediate'} | Example: 00:00 = midnight, 12:00 = noon`}
          </p>
        </div>
      </SettingsSection>

      {/* Deposit settings */}
      <SettingsSection title={t('depositSettings')}>
        <SettingField label={`${t('minDeposit')} (USDT)`} type="number" value={settings.minDeposit.toString()} onChange={(v) => update('minDeposit', Number(v))} />
        <label className="flex items-center gap-2 text-white text-sm">
          <input
            type="checkbox"
            checked={settings.autoApproveDeposit}
            onChange={(e) => update('autoApproveDeposit', e.target.checked)}
            className="rounded"
          />
          {locale === 'ar' ? 'الموافقة التلقائية على الإيداعات' : 'Auto-approve deposits'}
        </label>
        {/* First deposit bonus */}
        <div className="glass rounded-xl p-3 bg-gradient-to-r from-amber-500/10 to-transparent">
          <p className="text-xs text-amber-400 font-medium mb-2">
            {locale === 'ar' ? '🎁 مكافأة أول إيداع' : '🎁 First Deposit Bonus'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-white/40 mb-1 block">
                {locale === 'ar' ? 'القيمة' : 'Value'}
              </label>
              <input
                type="number"
                value={(settings.firstDepositBonus || 0).toString()}
                onChange={(e) => update('firstDepositBonus', Number(e.target.value))}
                className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-lg py-2 px-3 text-white text-sm"
              />
            </div>
            <div>
              <label className="text-[10px] text-white/40 mb-1 block">
                {locale === 'ar' ? 'النوع' : 'Type'}
              </label>
              <select
                value={settings.firstDepositBonusType || 'percent'}
                onChange={(e) => update('firstDepositBonusType', e.target.value)}
                className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-lg py-2 px-3 text-white text-sm"
              >
                <option value="percent" className="bg-slate-900">{locale === 'ar' ? 'نسبة %' : 'Percent %'}</option>
                <option value="fixed" className="bg-slate-900">{locale === 'ar' ? 'ثابت USDT' : 'Fixed USDT'}</option>
              </select>
            </div>
          </div>
          <p className="text-[10px] text-white/30 mt-1">
            {locale === 'ar' ? '0 = بدون مكافأة | مثال: 10% على 100 USDT = 10 USDT إضافية' : '0 = no bonus | Example: 10% on 100 USDT = 10 USDT extra'}
          </p>
        </div>
      </SettingsSection>

      {/* Withdrawal settings */}
      <SettingsSection title={t('withdrawalSettings')}>
        <SettingField label={`${t('minWithdrawal')} (USDT)`} type="number" value={settings.minWithdrawal.toString()} onChange={(v) => update('minWithdrawal', Number(v))} />
        <SettingField label={`${t('withdrawalFee')}`} type="number" value={settings.withdrawalFee.toString()} onChange={(v) => update('withdrawalFee', Number(v))} />
        <div>
          <label className="text-xs text-white/60 mb-1.5 block">{locale === 'ar' ? 'نوع الرسوم' : 'Fee Type'}</label>
          <select
            value={settings.withdrawalFeeType}
            onChange={(e) => update('withdrawalFeeType', e.target.value)}
            className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm"
          >
            <option value="percent" className="bg-slate-900">{locale === 'ar' ? 'نسبة مئوية %' : 'Percent (%)'}</option>
            <option value="fixed" className="bg-slate-900">{locale === 'ar' ? 'مبلغ ثابت' : 'Fixed amount'}</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-white text-sm">
          <input
            type="checkbox"
            checked={settings.autoApproveWithdrawal}
            onChange={(e) => update('autoApproveWithdrawal', e.target.checked)}
            className="rounded"
          />
          {locale === 'ar' ? 'الموافقة التلقائية على السحوبات' : 'Auto-approve withdrawals'}
        </label>
      </SettingsSection>

      {/* Referral settings */}
      <SettingsSection title={t('referralSettings')}>
        <p className="text-[10px] text-white/40 mb-3">
          {locale === 'ar' ? 'عمولة نسبة مئوية من كل إيداع يقوم به المستخدم المُحال' : 'Percentage commission from each deposit made by referred user'}
        </p>
        <div className="grid grid-cols-3 gap-3">
          <SettingField label={`${t('level1')} (%)`} type="number" value={((settings.referralLevel1Fixed || 0.10) * 100).toString()} onChange={(v) => update('referralLevel1Fixed', Number(v) / 100)} />
          <SettingField label={`${t('level2')} (%)`} type="number" value={((settings.referralLevel2Fixed || 0.05) * 100).toString()} onChange={(v) => update('referralLevel2Fixed', Number(v) / 100)} />
          <SettingField label={`${t('level3')} (%)`} type="number" value={((settings.referralLevel3Fixed || 0.02) * 100).toString()} onChange={(v) => update('referralLevel3Fixed', Number(v) / 100)} />
        </div>
        <p className="text-[10px] text-amber-400/60 mt-2">
          {locale === 'ar' ? 'مثال: L1 = 10% → إيداع 100 USDT → العمولة = 10 USDT' : 'Example: L1 = 10% → deposit 100 USDT → commission = 10 USDT'}
        </p>
      </SettingsSection>

      {/* ===== Referral Gate Settings ===== */}
      <SettingsSection title={t('referralGateSettings')}>
        <div className="glass rounded-xl p-3 bg-blue-500/5 border border-blue-500/20 flex items-start gap-2 mb-2">
          <Users className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-white/60 leading-relaxed">
            {locale === 'ar'
              ? 'بوابة الإحالات تتحكم في السماح بالسحب بناءً على عدد الأصدقاء الذين دعاهم المستخدم. يمكنك رفض السحب، تأخيره لساعات محددة، أو التنبيه فقط. كما يقترح النظام على المستخدم الترقية للخطة التالية كبديل.'
              : 'The referral gate controls whether withdrawals are allowed based on how many friends the user has invited. You can block the withdrawal, delay it for a set number of hours, or just warn. The system also suggests upgrading to the next plan as an alternative.'}
          </p>
        </div>

        {/* Enable toggle */}
        <label className="flex items-center gap-2 text-white text-sm bg-green-500/5 rounded-xl p-3 border border-green-500/20">
          <input
            type="checkbox"
            checked={settings.enableReferralGate ?? false}
            onChange={(e) => update('enableReferralGate', e.target.checked)}
            className="rounded"
          />
          <ShieldCheck className="w-4 h-4 text-green-400" />
          {t('enableReferralGate')}
        </label>

        {/* Min referrals required */}
        <div>
          <label className="text-xs text-white/60 mb-1.5 block flex items-center gap-1.5">
            <Users className="w-3 h-3" />
            {t('minReferralsForWithdrawal')}
          </label>
          <input
            type="number"
            min={1}
            value={(settings.minReferralsForWithdrawal ?? 3).toString()}
            onChange={(e) => update('minReferralsForWithdrawal', Math.max(1, Number(e.target.value)))}
            disabled={!settings.enableReferralGate}
            className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15 disabled:opacity-50"
          />
          <p className="text-[10px] text-white/40 mt-1">
            {locale === 'ar' ? 'مثال: 3 = يجب على المستخدم دعوة 3 أصدقاء على الأقل للسماح بالسحب' : 'Example: 3 = user must invite at least 3 friends to withdraw'}
          </p>
        </div>

        {/* Gate mode */}
        <div>
          <label className="text-xs text-white/60 mb-1.5 block flex items-center gap-1.5">
            <ShieldAlert className="w-3 h-3" />
            {t('referralGateMode')}
          </label>
          <select
            value={settings.referralGateMode ?? 'block'}
            onChange={(e) => update('referralGateMode', e.target.value)}
            disabled={!settings.enableReferralGate}
            className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15 disabled:opacity-50"
          >
            <option value="block" className="bg-slate-900">{t('referralGateModeBlock')} 🚫</option>
            <option value="delay" className="bg-slate-900">{t('referralGateModeDelay')} ⏳</option>
            <option value="upgrade_only" className="bg-slate-900">{t('referralGateModeUpgrade')} ℹ️</option>
          </select>
          <p className="text-[10px] text-white/40 mt-1">
            {settings.referralGateMode === 'block' && (locale === 'ar' ? '🚫 يرفض طلب السحب فوراً مع رسالة توضح عدد الإحالات المطلوبة' : '🚫 Rejects the withdrawal immediately with a message showing the required referrals')}
            {settings.referralGateMode === 'delay' && (locale === 'ar' ? '⏳ يقبل الطلب لكن يضعه في حالة معلّقة لمدة محددة' : '⏳ Accepts the request but holds it pending for a set duration')}
            {settings.referralGateMode === 'upgrade_only' && (locale === 'ar' ? 'ℹ️ يسمح بالسحب لكن يعرض تنبيهاً ينصح بإكمال الإحالات' : 'ℹ️ Allows the withdrawal but shows a warning recommending to complete referrals')}
          </p>
        </div>

        {/* Delay hours (only when mode=delay) */}
        <div>
          <label className="text-xs text-white/60 mb-1.5 block flex items-center gap-1.5">
            <Clock className="w-3 h-3" />
            {t('referralGateDelayHours')}
          </label>
          <input
            type="number"
            min={1}
            value={(settings.referralGateDelayHours ?? 24).toString()}
            onChange={(e) => update('referralGateDelayHours', Math.max(1, Number(e.target.value)))}
            disabled={!settings.enableReferralGate || settings.referralGateMode !== 'delay'}
            className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15 disabled:opacity-50"
          />
          <p className="text-[10px] text-white/40 mt-1">
            {locale === 'ar' ? 'عدد ساعات تعليق الطلب قبل الإفراج عنه' : 'Number of hours to hold the withdrawal before releasing it'}
          </p>
        </div>
      </SettingsSection>

      {/* Support settings */}
      <SettingsSection title={t('supportSettings')}>
        <SettingField label={t('supportEmail')} value={settings.supportEmail} onChange={(v) => update('supportEmail', v)} />
        <SettingField label={t('supportPhone')} value={settings.supportPhone} onChange={(v) => update('supportPhone', v)} />
        <SettingField label={t('supportTelegram')} value={settings.supportTelegram} onChange={(v) => update('supportTelegram', v)} />
      </SettingsSection>

      {/* Admin Account - Change Email & Password */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="lux-card rounded-2xl p-6 shadow-[inset_0_0_0_1px_rgba(229,83,75,0.25),0_24px_48px_-24px_rgba(0,0,0,0.5)]"
      >
        <div className="flex items-center gap-2 mb-1">
          <ShieldAlert className="w-5 h-5 text-red-400" />
          <h3 className="text-base font-semibold text-white">
            {locale === 'ar' ? 'حساب الإدارة' : 'Admin Account'}
          </h3>
        </div>
        <p className="text-xs text-white/40 mb-4">
          {locale === 'ar'
            ? 'تغيير البريد الإلكتروني وكلمة المرور الخاصة بالإدارة. سيتم حذف البيانات القديمة نهائياً ويجب تسجيل الدخول مجدداً.'
            : 'Change admin email and password. Old credentials will be permanently deleted and you must login again.'}
        </p>

        <div className="space-y-3">
          {/* Current password (required for security) */}
          <div>
            <label className="text-xs text-white/60 mb-1.5 block flex items-center gap-1">
              <KeyRound className="w-3 h-3" />
              {locale === 'ar' ? 'كلمة المرور الحالية (مطلوبة للتأكيد)' : 'Current Password (required for confirmation)'}
            </label>
            <input
              type="password"
              value={credForm.currentPassword}
              onChange={(e) => setCredForm({ ...credForm, currentPassword: e.target.value })}
              placeholder={locale === 'ar' ? 'أدخل كلمة المرور الحالية' : 'Enter current password'}
              className="w-full bg-white/5 border border-red-500/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-red-500/50"
            />
          </div>

          {/* New phone */}
          <div>
            <label className="text-xs text-white/60 mb-1.5 block flex items-center gap-1">
              <Mail className="w-3 h-3" />
              {locale === 'ar' ? 'رقم الهاتف الجديد' : 'New Phone'}
            </label>
            <input
              type="tel"
              value={credForm.newPhone}
              onChange={(e) => setCredForm({ ...credForm, newPhone: e.target.value })}
              placeholder={locale === 'ar' ? 'الرقم الجديد (اتركه فارغاً لعدم التغيير)' : 'New phone (leave empty to keep current)'}
              className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15"
            />
            <p className="text-[10px] text-white/40 mt-1">
              {locale === 'ar' ? '6-15 رقماً (بدون مسافات أو +)' : '6-15 digits (no spaces or +)'}
            </p>
          </div>

          {/* New password */}
          <div>
            <label className="text-xs text-white/60 mb-1.5 block flex items-center gap-1">
              <KeyRound className="w-3 h-3" />
              {locale === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}
            </label>
            <input
              type="password"
              value={credForm.newPassword}
              onChange={(e) => setCredForm({ ...credForm, newPassword: e.target.value })}
              placeholder={locale === 'ar' ? 'كلمة المرور الجديدة (اتركها فارغة لعدم التغيير)' : 'New password (leave empty to keep current)'}
              className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15"
            />
            <p className="text-[10px] text-white/40 mt-1">
              {locale === 'ar' ? '6 أحرف على الأقل' : 'Minimum 6 characters'}
            </p>
          </div>

          {/* Warning box */}
          <div className="glass rounded-xl p-3 bg-red-500/5 border border-red-500/20 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-white/60 leading-relaxed">
              {locale === 'ar'
                ? 'تحذير: سيتم استبدال رقم الهاتف وكلمة المرور القديمة نهائياً. بعد الحفظ سيتم تسجيل خروجك تلقائياً ويجب تسجيل الدخول بالبيانات الجديدة.'
                : 'Warning: Old phone and password will be permanently replaced. After saving, you will be automatically logged out and must login with the new credentials.'}
            </p>
          </div>

          {/* Save button */}
          <button
            onClick={handleUpdateCredentials}
            disabled={savingCred}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-red-500 to-orange-600 text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50 hover:scale-[1.02] transition-transform"
          >
            {savingCred ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <ShieldAlert className="w-4 h-4" />
                {locale === 'ar' ? 'تحديث بيانات الإدارة' : 'Update Admin Credentials'}
              </>
            )}
          </button>
        </div>
      </motion.div>

      {/* Email Service (Google Apps Script) */}
      <SettingsSection title={locale === 'ar' ? 'خدمة البريد الإلكتروني' : 'Email Service'}>
        <SettingField
          label={locale === 'ar' ? 'رابط Google Apps Script' : 'Google Apps Script URL'}
          value={settings.googleScriptUrl || ''}
          onChange={(v) => update('googleScriptUrl', v)}
        />
        <SettingField
          label={locale === 'ar' ? 'كلمة سر الخدمة (اختياري)' : 'Service Secret (optional)'}
          value={settings.emailServiceSecret || ''}
          onChange={(v) => update('emailServiceSecret', v)}
        />
        <p className="text-[10px] text-white/40">
          {locale === 'ar'
            ? 'لتفعيل نسيت كلمة المرور، أنشئ Google Apps Script وأضف الرابط هنا. اتركه فارغاً لتعطيل البريد.'
            : 'To enable forgot password, create a Google Apps Script and add the URL here. Leave empty to disable email.'}
        </p>
      </SettingsSection>

      {/* Maintenance */}
      <SettingsSection title={t('maintenance')}>
        <label className="flex items-center gap-2 text-white text-sm">
          <input
            type="checkbox"
            checked={settings.maintenanceMode}
            onChange={(e) => update('maintenanceMode', e.target.checked)}
            className="rounded"
          />
          {t('maintenanceMode')}
        </label>
        <SettingField label={t('maintenanceMessage')} value={settings.maintenanceMessage} onChange={(v) => update('maintenanceMessage', v)} textarea />
      </SettingsSection>

      {/* Legal content */}
      <SettingsSection title={locale === 'ar' ? 'المحتوى القانوني' : 'Legal Content'}>
        <SettingField label={`${t('terms')} (EN)`} value={settings.termsContent} onChange={(v) => update('termsContent', v)} textarea />
        <SettingField label={`${t('terms')} (AR)`} value={settings.termsContentAr} onChange={(v) => update('termsContentAr', v)} textarea />
        <SettingField label={`${t('privacy')} (EN)`} value={settings.privacyContent} onChange={(v) => update('privacyContent', v)} textarea />
        <SettingField label={`${t('privacy')} (AR)`} value={settings.privacyContentAr} onChange={(v) => update('privacyContentAr', v)} textarea />
      </SettingsSection>

      {/* Save button at bottom */}
      <div className="flex justify-end pt-4">
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-8 py-3 rounded-xl btn-gold text-white font-semibold flex items-center gap-2 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {t('saveSettings')}
        </button>
      </div>
    </div>
  )
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="lux-card premium-card rounded-2xl p-6"
    >
      <h3 className="text-base font-semibold text-white mb-4">{title}</h3>
      <div className="space-y-3">{children}</div>
    </motion.div>
  )
}

function SettingField({ label, value, onChange, type = 'text', textarea = false }: { label: string; value: string; onChange: (v: string) => void; type?: string; textarea?: boolean }) {
  return (
    <div>
      <label className="text-xs text-white/60 mb-1.5 block">{label}</label>
      {textarea ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={5}
          className="w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm resize-none focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15"
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full bg-[#D4AF37]/[0.04] border border-[#D4AF37]/20 rounded-xl py-2.5 px-4 text-white text-sm focus:outline-none focus:border-[#D4AF37]/60 focus:ring-4 focus:ring-[#D4AF37]/15 ${type === 'color' ? 'h-12 p-1' : ''}`}
        />
      )}
    </div>
  )
}
