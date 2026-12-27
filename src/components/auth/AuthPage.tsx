'use client'

import { useState, useEffect } from 'react'
import { useAuthStore, useUIStore } from '@/lib/store'
import { useI18n } from '@/hooks/use-i18n'
import { motion } from 'framer-motion'
import { Eye, EyeOff, Phone, Lock, User, Gift, ShieldCheck, Sparkles, TrendingUp, Globe, Moon, Sun, ArrowRight, ArrowLeft, CheckCircle2, Loader2, Bitcoin } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { Field } from '@/components/shared/Field'

/**
 * Arabic keyboards produce Arabic-Indic digits (٠١٢٣…) which JS `\d` does
 * not match — without converting them first, a correctly-typed Yemeni
 * phone number looks "invalid" (or empty) and login always fails.
 * Mirrors toEnglishDigits() in src/lib/auth.ts.
 */
function toEnglishDigitsClient(input: string): string {
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩'
  const extendedArabicIndic = '۰۱۲۳۴۵۶۷۸۹'
  return (input || '')
    .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(extendedArabicIndic.indexOf(d)))
}

export default function AuthPage() {
  const { t, locale, toggleLocale, isRTL } = useI18n()
  const theme = useUIStore((s) => s.theme)
  const toggleTheme = useUIStore((s) => s.toggleTheme)
  const setView = useUIStore((s) => s.setView)
  const setUser = useAuthStore((s) => s.setUser)
  const { toast } = useToast()

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [resetToken, setResetToken] = useState<string>('')
  const [forgotSent, setForgotSent] = useState(false)
  const [form, setForm] = useState({
    name: '',
    phone: '',
    password: '',
    referralCode: '',
    agreeToTerms: false,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [platformName, setPlatformName] = useState<string>('')
  const [footerText, setFooterText] = useState<string>('')

  // Read referral code / reset token from URL + fetch platform settings
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const ref = params.get('ref')
      if (ref) setForm((f) => ({ ...f, referralCode: ref }))
      // Check for password reset token
      const reset = params.get('reset')
      if (reset) {
        setResetToken(reset)
        setMode('reset')
      }
    }
    // Fetch platform name dynamically
    fetch('/api/settings')
      .then((r) => r.json())
      .then((data) => {
        if (data.platformName) {
          setPlatformName(locale === 'ar' ? (data.platformNameAr || data.platformName) : data.platformName)
        }
        if (data.footerText) {
          setFooterText(locale === 'ar' ? (data.footerTextAr || data.footerText) : data.footerText)
        }
      })
      .catch(() => {})
  }, [locale])

  const validate = () => {
    const e: Record<string, string> = {}
    if (mode === 'register' && !form.name) e.name = t('name')
    if (mode !== 'forgot' && !form.password) e.password = t('password')
    if (mode === 'login' && !form.phone) e.phone = t('phone')
    if (mode === 'register') {
      if (!form.phone) e.phone = t('phone')
      if (!form.agreeToTerms) e.agreeToTerms = t('mustAgreeTerms')
      if (form.password.length < 6) e.password = t('error')
    }
    if (mode === 'login' || mode === 'register') {
      // Validate phone: 6-15 digits after stripping non-digits.
      // Convert Arabic-Indic digits first, otherwise a phone typed with an
      // Arabic keyboard (٧٧٣١٧٨٦٨٤) is stripped to "" and wrongly rejected.
      const digits = toEnglishDigitsClient(form.phone || '').replace(/[^0-9]/g, '')
      if (form.phone && !/^\d{6,15}$/.test(digits)) e.phone = t('invalidPhone')
    }
    if (mode === 'reset') {
      if (!form.password) e.password = t('password')
      if (form.password.length < 6) e.password = t('error')
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      // Handle forgot password. The field holds a PHONE number for almost
      // all users now, so send it as `phone` too — the server looks the
      // account up by phone (with every stored format) instead of treating
      // the number as an email address that will never match.
      if (mode === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: form.phone, email: form.phone }),
        })
        const data = await res.json()

        if (data.emailSent) {
          // Email sent successfully
          setForgotSent(true)
          toast({
            variant: 'success',
            title: '✅ ' + (locale === 'ar' ? 'تم إرسال رابط إعادة التعيين' : 'Reset link sent'),
            description: locale === 'ar'
              ? 'تحقق من بريدك الإلكتروني (البريد الوارد أو الرسائل غير المرغوب فيها)'
              : 'Check your email inbox (or spam folder)',
          })
        } else if (data.resetUrl) {
          // Email failed - show reset link directly
          setForgotSent(true)
          toast({
            variant: 'warning',
            title: '⚠️ ' + (locale === 'ar' ? 'تعذر إرسال البريد - استخدم الرابط' : 'Email failed - use link'),
            description: locale === 'ar' ? 'اضغط هنا لنسخ الرابط' : 'Click to copy link',
          })
          // Show the reset link in a copyable format
          setTimeout(() => {
            navigator.clipboard?.writeText(data.resetUrl).catch(() => {})
            toast({
              variant: 'success',
              title: '🔗 ' + (locale === 'ar' ? 'رابط إعادة التعيين' : 'Reset Link'),
              description: data.resetUrl,
            })
          }, 500)
        } else {
          setForgotSent(true)
          toast({
            variant: 'success',
            title: '✅ ' + (locale === 'ar' ? 'تم إرسال رابط إعادة التعيين' : 'Reset link sent'),
            description: locale === 'ar'
              ? 'إذا كان البريد موجوداً، ستصلك رسالة بإعادة التعيين'
              : 'If the email exists, you will receive a reset link',
          })
        }
        setLoading(false)
        return
      }

      // Handle reset password
      if (mode === 'reset') {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: resetToken, newPassword: form.password }),
        })
        const data = await res.json()
        if (!res.ok) {
          toast({
            variant: 'destructive',
            title: '❌ ' + t('error'),
            description: data.error === 'invalid_or_expired_token'
              ? (locale === 'ar' ? 'الرابط منتهي الصلاحية أو غير صالح' : 'Link expired or invalid')
              : t('error'),
          })
          setLoading(false)
          return
        }
        toast({
          variant: 'success',
          title: '✅ ' + (locale === 'ar' ? 'تم تغيير كلمة المرور بنجاح' : 'Password reset successfully'),
          description: locale === 'ar' ? 'يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة' : 'You can now login with your new password',
        })
        // Clear URL and go to login
        window.history.replaceState({}, '', window.location.pathname)
        setResetToken('')
        setMode('login')
        setForm({ ...form, password: '' })
        setLoading(false)
        return
      }

      // Handle login / register (phone-based)
      const action = mode === 'login' ? 'login' : 'register'
      const payload: any = { action }
      if (mode === 'login') {
        payload.phone = form.phone
        payload.password = form.password
      } else if (mode === 'register') {
        Object.assign(payload, {
          name: form.name,
          phone: form.phone,
          password: form.password,
          referralCode: form.referralCode,
          agreeToTerms: form.agreeToTerms,
        })
      }

      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()

      if (!res.ok) {
        const errorKey = data.error || 'error'
        let msg = errorKey
        if (errorKey === 'invalid_credentials') msg = t('invalidCredentials')
        else if (errorKey === 'phone_exists') msg = t('phoneExists')
        else if (errorKey === 'invalid_phone') msg = t('invalidPhone')
        else if (errorKey === 'password_mismatch') msg = t('passwordMismatch')
        else if (errorKey === 'must_agree_terms') msg = t('mustAgreeTerms')
        else if (errorKey === 'missing_fields') msg = t('error')
        else if (errorKey === 'account_suspended') msg = t('accessDenied')
        else if (errorKey === 'password_too_short') msg = t('error')
        else if (errorKey === 'server_error') msg = t('loginFailed')
        else if (errorKey === 'invalid_referral_code') msg = t('error')
        else if (errorKey === 'email_exists') msg = t('phoneExists') // legacy fallback

        toast({
          variant: 'destructive',
          title: '❌ ' + t('error'),
          description: msg,
        })
        setLoading(false)
        return
      }

      if (data.user) {
        setUser(data.user)
        toast({
          variant: 'success',
          title: '✅ ' + (mode === 'login' ? t('loginSuccess') : t('registerSuccess')),
          description: `${t('welcomeBack')}, ${data.user.name}`,
        })
        if (data.user.language) {
          useUIStore.getState().setLocale(data.user.language)
        }
        if (data.user.role === 'admin') {
          setView('admin')
        } else {
          setView('dashboard')
        }
      } else {
        toast({ variant: 'success', title: '✅ ' + t('success') })
        setMode('login')
      }
    } catch (err) {
      toast({
        variant: 'destructive',
        title: '❌ ' + t('error'),
        description: t('loginFailed'),
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 relative overflow-hidden bg-[#070605]">
      {/* Animated background mesh */}
      <div className="absolute inset-0 gradient-mesh opacity-80" />
      <div className="absolute inset-0">
        <div className="absolute top-0 -left-40 w-[28rem] h-[28rem] bg-[#D4AF37]/[0.13] rounded-full blur-3xl animate-drift" />
        <div className="absolute bottom-0 -right-40 w-96 h-96 bg-[#A97E22]/[0.11] rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 w-96 h-96 bg-[#E9CE7A]/[0.08] rounded-full blur-3xl animate-drift" style={{ animationDelay: '2s' }} />
      </div>
      {/* Vignette */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 90% 80% at 50% 45%, transparent 55%, rgba(0,0,0,0.55) 100%)' }} />

      {/* Top controls */}
      <div className="absolute top-4 right-4 z-20 flex gap-2">
        <button
          onClick={toggleLocale}
          className="glass rounded-full p-3 hover:bg-white/10 transition-colors"
          aria-label="Toggle language"
        >
          <Globe className="w-5 h-5 text-white" />
        </button>
        <button
          onClick={toggleTheme}
          className="glass rounded-full p-3 hover:bg-white/10 transition-colors"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5 text-white" /> : <Moon className="w-5 h-5 text-white" />}
        </button>
      </div>

      {/* Language indicator */}
      <div className="absolute top-4 left-4 z-20 glass rounded-full px-4 py-2 text-xs font-medium text-white/80">
        {locale === 'ar' ? '🇸🇦 العربية' : '🇬🇧 English'}
      </div>

      {/* Main auth card */}
      <motion.div
        key={mode}
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md"
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        <div className="lux-card rounded-[28px] p-8 sm:p-10">
          {/* Logo & branding */}
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', duration: 1 }}
              className="inline-flex items-center justify-center w-20 h-20 mb-5 rounded-[22px] bg-gradient-to-br from-[#F3E29F] via-[#D4AF37] to-[#8A641B] glow-gold ring-1 ring-white/30"
            >
              <img src="/icon-192.png" alt="Dexto" className="w-12 h-12 rounded-2xl" />
            </motion.div>
            <p className="font-display text-[11px] font-extrabold tracking-[0.5em] text-shine-gold mb-3 ps-2" dir="ltr">DEXTO</p>
            <h1 className="text-2xl font-bold text-[#F4EDDD] mb-1.5">
              {mode === 'login' && t('welcomeBack')}
              {mode === 'register' && t('joinNow')}
              {mode === 'forgot' && t('resetPassword')}
              {mode === 'reset' && (locale === 'ar' ? 'كلمة مرور جديدة' : 'New Password')}
            </h1>
            <p className="text-sm text-white/60">
              {mode === 'login' && t('signInToContinue')}
              {mode === 'register' && t('createAccountToStart')}
              {mode === 'forgot' && t('resetPasswordDesc')}
              {mode === 'reset' && (locale === 'ar' ? 'أدخل كلمة المرور الجديدة' : 'Enter your new password')}
            </p>
            <div className="lux-ornament mt-6 max-w-[230px] mx-auto">
              <span className="lux-diamond" />
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <Field
                icon={<User className="w-4 h-4" />}
                placeholder={t('name')}
                value={form.name}
                onChange={(v) => setForm({ ...form, name: v })}
                error={errors.name}
                type="text"
                isRTL={isRTL}
              />
            )}

            {/* Phone field - show for login, register, forgot (NOT reset) */}
            {mode !== 'reset' && (
              <Field
                icon={<Phone className="w-4 h-4" />}
                placeholder={mode === 'forgot' ? (locale === 'ar' ? 'رقم الهاتف أو البريد' : 'Phone or Email') : t('phone')}
                value={form.phone}
                onChange={(v) => setForm({ ...form, phone: v })}
                error={errors.phone}
                type="tel"
                isRTL={isRTL}
              />
            )}

            {/* Password field - show for login, register, reset (NOT forgot) */}
            {mode !== 'forgot' && (
              <div className="relative">
                <Field
                  icon={<Lock className="w-4 h-4" />}
                  placeholder={mode === 'reset' ? (locale === 'ar' ? 'كلمة المرور الجديدة' : 'New Password') : t('password')}
                  value={form.password}
                  onChange={(v) => setForm({ ...form, password: v })}
                  error={errors.password}
                  type={showPassword ? 'text' : 'password'}
                  isRTL={isRTL}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute top-1/2 -translate-y-1/2 ${isRTL ? 'left-3.5' : 'right-3.5'} text-[#A79B83] hover:text-[#E9CE7A] transition-colors`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}

            {mode === 'register' && (
              <>
                <Field
                  icon={<Gift className="w-4 h-4" />}
                  placeholder={`${t('referralCode')} (${t('optional')})`}
                  value={form.referralCode}
                  onChange={(v) => setForm({ ...form, referralCode: v })}
                  type="text"
                  isRTL={isRTL}
                />
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={form.agreeToTerms}
                      onChange={(e) => setForm({ ...form, agreeToTerms: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className={`w-5 h-5 rounded-md border-2 transition-all flex items-center justify-center ${form.agreeToTerms ? 'bg-gradient-to-br from-[#E9CE7A] to-[#B08D2E] border-[#D4AF37] shadow-[0_0_12px_rgba(212,175,55,0.45)]' : 'border-white/30 group-hover:border-[#D4AF37]/60'}`}>
                      {form.agreeToTerms && <CheckCircle2 className="w-full h-full text-[#221A08] p-0.5" />}
                    </div>
                  </div>
                  <span className="text-xs text-white/70">
                    {t('agreeToTerms')}
                  </span>
                </label>
                {errors.agreeToTerms && (
                  <p className="text-xs text-red-400">{errors.agreeToTerms}</p>
                )}
              </>
            )}

            {mode === 'login' && (
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-white/70">
                  <input type="checkbox" className="rounded border-white/30 bg-transparent" />
                  {t('rememberMe')}
                </label>
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-blue-400 hover:text-blue-300 transition-colors"
                >
                  {t('forgotPassword')}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-gold w-full py-4 rounded-2xl text-[15px] font-bold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {mode === 'login' && t('login')}
                  {mode === 'register' && t('createAccount')}
                  {mode === 'forgot' && t('sendResetLink')}
                  {mode === 'reset' && (locale === 'ar' ? 'إعادة تعيين كلمة المرور' : 'Reset Password')}
                  {isRTL ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </>
              )}
            </button>
          </form>

          {/* Mode switch */}
          {mode !== 'forgot' && mode !== 'reset' && (
            <div className="mt-6 text-center text-sm text-white/60">
              {mode === 'login' ? t('dontHaveAccount') : t('alreadyHaveAccount')}{' '}
              <button
                onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
                className="text-blue-400 hover:text-blue-300 font-semibold transition-colors"
              >
                {mode === 'login' ? t('register') : t('login')}
              </button>
            </div>
          )}

          {mode === 'forgot' && (
            <div className="mt-6 text-center text-sm text-white/60">
              <button
                onClick={() => { setMode('login'); setForgotSent(false) }}
                className="text-blue-400 hover:text-blue-300 font-semibold transition-colors inline-flex items-center gap-1"
              >
                {isRTL ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                {t('backToLogin')}
              </button>
            </div>
          )}

          {mode === 'reset' && (
            <div className="mt-6 text-center text-sm text-white/60">
              <button
                onClick={() => { setMode('login'); setResetToken(''); window.history.replaceState({}, '', window.location.pathname) }}
                className="text-blue-400 hover:text-blue-300 font-semibold transition-colors inline-flex items-center gap-1"
              >
                {isRTL ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                {t('backToLogin')}
              </button>
            </div>
          )}

          {/* Features badges */}
          {mode === 'register' && (
            <div className="mt-6 pt-6 border-t border-white/10">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <ShieldCheck className="w-5 h-5 mx-auto text-green-400 mb-1" />
                  <p className="text-[10px] text-white/60">{locale === 'ar' ? 'آمن 100%' : '100% Secure'}</p>
                </div>
                <div>
                  <TrendingUp className="w-5 h-5 mx-auto text-blue-400 mb-1" />
                  <p className="text-[10px] text-white/60">{locale === 'ar' ? 'أرباح يومية' : 'Daily Profits'}</p>
                </div>
                <div>
                  <Sparkles className="w-5 h-5 mx-auto text-amber-400 mb-1" />
                  <p className="text-[10px] text-white/60">{locale === 'ar' ? 'فاخر' : 'Premium'}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-white/40 mt-6">
          {platformName ? `© 2026 ${platformName}` : (footerText || '© 2026 Crypto Mining Investment Platform')}
        </p>
      </motion.div>
    </div>
  )
}
