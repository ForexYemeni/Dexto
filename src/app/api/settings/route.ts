import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// Public defaults served whenever the settings row is missing OR the
// database is unreachable. Previously a DB error here produced an HTML 500
// page; every client calling res.json() (settings widget, legal pages, …)
// then threw and some screens broke intermittently. Always answer JSON.
const DEFAULT_SETTINGS = {
  platformName: 'Crypto Mining Investment Platform',
  platformNameAr: 'منصة التعدين والاستثمار للعملات الرقمية',
  primaryColor: '#C9A227',
  accentColor: '#A97E22',
  defaultLanguage: 'ar',
  supportEmail: 'support@cryptomining.io',
  supportPhone: '',
  supportTelegram: '',
  maintenanceMode: false,
  maintenanceMessage: '',
  footerText: '© 2026 Crypto Mining Investment Platform',
  footerTextAr: '© 2026 منصة التعدين والاستثمار للعملات الرقمية',
  termsContent: '',
  termsContentAr: '',
  privacyContent: '',
  privacyContentAr: '',
  faqContent: '[]',
  faqContentAr: '[]',
}

// GET /api/settings - public settings (no auth needed)
export async function GET(req: NextRequest) {
  try {
    const settings = await db.systemSetting.findFirst()

    if (!settings) {
      return NextResponse.json(DEFAULT_SETTINGS)
    }

    return NextResponse.json({
      platformName: settings.platformName,
      platformNameAr: settings.platformNameAr,
      logo: settings.logo,
      primaryColor: settings.primaryColor,
      accentColor: settings.accentColor,
      defaultLanguage: settings.defaultLanguage,
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
      supportTelegram: settings.supportTelegram,
      maintenanceMode: settings.maintenanceMode,
      maintenanceMessage: settings.maintenanceMessage,
      footerText: settings.footerText,
      footerTextAr: settings.footerTextAr,
      termsContent: settings.termsContent,
      termsContentAr: settings.termsContentAr,
      privacyContent: settings.privacyContent,
      privacyContentAr: settings.privacyContentAr,
      faqContent: settings.faqContent,
      faqContentAr: settings.faqContentAr,
      minDeposit: settings.minDeposit,
      minWithdrawal: settings.minWithdrawal,
      withdrawalFee: settings.withdrawalFee,
    })
  } catch (e) {
    console.error('[settings] GET failed, serving defaults:', e)
    return NextResponse.json(DEFAULT_SETTINGS)
  }
}
