'use client'

import { useEffect, useState } from 'react'
import { useAuthStore, useUIStore } from '@/lib/store'
import { useI18n } from '@/hooks/use-i18n'
import AuthPage from '@/components/auth/AuthPage'
import { Sidebar, TopBar } from '@/components/layout/Sidebar'
import { DashboardView } from '@/components/dashboard/DashboardView'
import { MiningView } from '@/components/mining/MiningView'
import { DepositView } from '@/components/deposit/DepositView'
import { WithdrawalView } from '@/components/withdrawal/WithdrawalView'
import { WalletView } from '@/components/wallet/WalletView'
import { ReferralsView } from '@/components/referrals/ReferralsView'
import { TasksView } from '@/components/tasks/TasksView'
import { NotificationsView } from '@/components/notifications/NotificationsView'
import { SupportView } from '@/components/support/SupportView'
import { LegalView, ProfileView } from '@/components/legal/LegalViews'
import { AdminView } from '@/components/admin/AdminView'
import { AdminDashboard } from '@/components/admin/AdminDashboard'
import { AdminUsers } from '@/components/admin/AdminUsers'
import { AdminPlans } from '@/components/admin/AdminPlans'
import { AdminPayments } from '@/components/admin/AdminPayments'
import { AdminWallets } from '@/components/admin/AdminWallets'
import { AdminTickets } from '@/components/admin/AdminTickets'
import { AdminSettings } from '@/components/admin/AdminSettings'
import { AdminLogs } from '@/components/admin/AdminLogs'
import { AdminTasks } from '@/components/admin/AdminTasks'
import { initSocket } from '@/lib/socket-client'
import { Toaster as ShadcnToaster } from '@/components/ui/toaster'
import { Toaster as SonnerToaster } from '@/components/ui/sonner'
import { PWAInstallCard } from '@/components/PWAInstallCard'

export default function Home() {
  const { isRTL, locale } = useI18n()
  const { isAuthenticated, user } = useAuthStore()
  const { view } = useUIStore()
  const [authChecked, setAuthChecked] = useState(false)

  // Dark-only luxury theme: always apply .dark and coerce any persisted
  // 'light' preference (the store also coerces setTheme to 'dark').
  useEffect(() => {
    document.documentElement.classList.add('dark')
    if (useUIStore.getState().theme !== 'dark') {
      useUIStore.getState().setTheme('dark')
    }
  }, [])

  // Apply direction
  useEffect(() => {
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr'
    document.documentElement.lang = locale
  }, [isRTL, locale])

  // Check auth on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth', { method: 'GET' })
        if (res.ok) {
          const data = await res.json()
          if (data.user) {
            useAuthStore.getState().setUser(data.user)
            useUIStore.getState().setLocale(data.user.language || 'ar')
            useUIStore.getState().setTheme('dark') // dark-only luxury identity
            // Set initial view based on role
            if (useUIStore.getState().view === 'login') {
              useUIStore.getState().setView(data.user.role === 'admin' ? 'admin' : 'dashboard')
            }
          }
        }
      } catch {}
      setAuthChecked(true)
    }
    checkAuth()
  }, [])

  // Initialize socket when authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      initSocket(user.id)
    }
  }, [isAuthenticated, user?.id])

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070605]">
        <div className="w-16 h-16 border-4 border-[#D4AF37]/25 border-t-[#D4AF37] rounded-full animate-spin" />
      </div>
    )
  }

  // Not authenticated - show auth page
  if (!isAuthenticated) {
    return (
      <>
        <AuthPage />
        <ShadcnToaster />
        <SonnerToaster />
        <PWAInstallCard />
      </>
    )
  }

  // Render current view
  const renderView = () => {
    // Admin views - only accessible to admins
    // The full AdminView (with all tabs including Admin Management) is shown
    // when the user navigates to 'admin' view. This is the default admin landing.
    if (user?.role === 'admin') {
      switch (view) {
        case 'admin': return <AdminView />
        case 'admin_users': return <AdminUsers />
        case 'admin_plans': return <AdminPlans />
        case 'admin_payments': return <AdminPayments />
        case 'admin_wallets': return <AdminWallets />
        case 'admin_tickets': return <AdminTickets />
        case 'admin_tasks': return <AdminTasks />
        case 'admin_settings': return <AdminSettings />
        case 'admin_logs': return <AdminLogs />
        case 'notifications': return <NotificationsView />
        default: return <AdminView />
      }
    }

    // User views
    switch (view) {
      case 'dashboard': return <DashboardView />
      case 'mining': return <MiningView />
      case 'deposit': return <DepositView />
      case 'withdrawal': return <WithdrawalView />
      case 'wallet': return <WalletView />
      case 'referrals': return <ReferralsView />
      case 'tasks': return <TasksView />
      case 'notifications': return <NotificationsView />
      case 'support': return <SupportView />
      case 'faq': return <LegalView type="faq" />
      case 'terms': return <LegalView type="terms" />
      case 'privacy': return <LegalView type="privacy" />
      case 'profile': return <ProfileView />
      default: return <DashboardView />
    }
  }

  return (
    <>
      <div className="min-h-screen text-foreground">
        {/* Background mesh */}
        <div className="fixed inset-0 gradient-mesh opacity-40 pointer-events-none" />

        <div className="relative flex">
          <Sidebar />
          <main className="flex-1 min-w-0">
            <TopBar />
            <div className="p-4 md:p-6 max-w-7xl mx-auto">
              {renderView()}
            </div>
          </main>
        </div>
      </div>
      <ShadcnToaster />
      <SonnerToaster />
      <PWAInstallCard />
    </>
  )
}
