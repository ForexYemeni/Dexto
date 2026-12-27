import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import {
  hashPassword, comparePassword, signToken, setAuthCookie,
  generateReferralCode, getCurrentUser, clearAuthCookie,
  normalizePhone, isValidPhone, phoneLookupVariants,
} from '@/lib/auth'
import { seedDatabase } from '@/lib/seed'
import { notifyAdmins } from '@/lib/notify-admins'

/**
 * Map a raw MongoDB user document (read via $runCommandRaw) to the shape
 * the rest of this file expects. Legacy documents may be missing fields
 * (status, balance, …) or store _id instead of id — fill sane defaults so
 * login never crashes on an old record.
 */
function normalizeLegacyUser(doc: any) {
  if (!doc) return null
  return {
    ...doc,
    id: doc.id ?? (doc._id?.toString?.() ?? doc._id),
    phone: doc.phone ?? '',
    email: doc.email ?? null,
    name: doc.name ?? '',
    passwordHash: doc.passwordHash ?? '',
    role: doc.role ?? 'user',
    // Missing status on legacy docs means the account predates the field —
    // treat it as active instead of locking the user out as "suspended".
    status: doc.status ?? 'active',
    allowedTabs: doc.allowedTabs ?? null,
    balance: doc.balance ?? 0,
    totalInvested: doc.totalInvested ?? 0,
    totalProfit: doc.totalProfit ?? 0,
    todayProfit: doc.todayProfit ?? 0,
    monthProfit: doc.monthProfit ?? 0,
    referralProfit: doc.referralProfit ?? 0,
    language: doc.language ?? 'ar',
    theme: doc.theme ?? 'dark',
    referralCode: doc.referralCode ?? '',
    avatar: doc.avatar ?? null,
  }
}

/**
 * Find a user by phone trying every known stored format
 * (canonical "773178684", "+967…" legacy "967773178684", "0773…", …).
 *
 * Falls back to a raw MongoDB query when Prisma throws — legacy documents
 * with phone=null make ANY Prisma read of the users collection fail with
 * "Error converting field phone…", which previously broke login for
 * everyone with an opaque 500 error.
 */
async function findUserByPhone(phoneInput: string) {
  const variants = phoneLookupVariants(phoneInput)
  try {
    return await db.user.findFirst({ where: { phone: { in: variants } } })
  } catch (prismaErr) {
    try {
      const res: any = await (db as any).$runCommandRaw({
        find: 'users',
        filter: { phone: { $in: variants } },
        limit: 1,
      })
      return normalizeLegacyUser(res?.cursor?.firstBatch?.[0])
    } catch {
      // Not MongoDB (e.g. local SQLite) or raw query failed — surface the
      // original Prisma error so the caller can return a clean JSON 500.
      throw prismaErr
    }
  }
}

/** Find a user by id, with the same raw-MongoDB fallback as findUserByPhone. */
async function findUserById(userId: string) {
  try {
    return await db.user.findUnique({ where: { id: userId } })
  } catch (prismaErr) {
    try {
      const res: any = await (db as any).$runCommandRaw({
        find: 'users',
        filter: { _id: userId },
        limit: 1,
      })
      return normalizeLegacyUser(res?.cursor?.firstBatch?.[0])
    } catch {
      throw prismaErr
    }
  }
}

// Auto-seed on first request + admin migration (idempotent)
// NOTE: `seeded` is only set to true on SUCCESS. If the migration throws,
// we leave it false so the next request will retry.
let seeded = false
async function ensureSeed() {
  if (seeded) return
  try {
    // db.user.count() THROWS on legacy databases containing documents with
    // phone=null (Prisma type conversion). Previously that error skipped
    // the admin migration entirely — i.e. in exactly the databases that
    // needed it. Fall back to a raw count, and if even that fails, still
    // attempt the (idempotent) migration instead of giving up.
    let userCount: number | null = null
    try {
      userCount = await db.user.count()
    } catch {
      try {
        const res: any = await (db as any).$runCommandRaw({ count: 'users' })
        userCount = res?.n ?? res?.count ?? null
      } catch {
        userCount = null
      }
    }

    if (userCount === 0) {
      // Fresh database — full seed (creates official admin 773178684 / admin123)
      await seedDatabase()
    } else {
      // Existing database (or count unknown because of legacy documents) —
      // ensure the official admin account is set up for phone-based
      // authentication (one-time migration from email→phone).
      await migrateAdminToPhone()
    }
    seeded = true
  } catch (e) {
    // Do NOT set seeded=true here — we want the next request to retry.
    console.error('ensureSeed error (will retry on next request):', e)
  }
}

/**
 * One-time migration: convert the legacy email-based admin account to the
 * phone-based official admin (phone: 773178684, password: admin123).
 *
 * Idempotency rules:
 *   1. If an admin with phone "773178684" already exists → do nothing (already migrated).
 *   2. If no admin exists at all → create the official admin.
 *   3. If an admin exists with phone=null (legacy email-based) → set phone to
 *      773178684 AND reset password to admin123.
 *   4. If an admin exists with a DIFFERENT phone (user changed it) → do nothing,
 *      we assume the user has intentionally customized the admin account.
 *
 * This runs on EVERY cold start until migration is complete, then becomes a no-op.
 */
/**
 * Raw-MongoDB-first migration. On production (MongoDB) legacy documents
 * with phone=null make the Prisma version below throw before it can fix
 * anything — leaving the admin with no phone-based login at all. Reading
 * and updating via $runCommandRaw bypasses Prisma's type validation.
 * On non-MongoDB databases (local SQLite) the raw commands throw and we
 * fall through to the Prisma implementation.
 */
async function migrateAdminToPhone() {
  try {
    const dbRaw = db as any
    const officialRes: any = await dbRaw.$runCommandRaw({
      find: 'users',
      filter: { phone: '773178684' },
      projection: { _id: 1 },
      limit: 1,
    })
    if (officialRes?.cursor?.firstBatch?.[0]) return // already migrated

    const adminRes: any = await dbRaw.$runCommandRaw({
      find: 'users',
      filter: { role: 'admin' },
      projection: { _id: 1, phone: 1 },
      limit: 1,
    })
    const admin = adminRes?.cursor?.firstBatch?.[0]

    if (!admin) {
      // No admin at all — create the official one (Prisma insert of a fresh
      // document is safe; it does not read legacy documents).
      await migrateAdminToPhonePrisma()
      return
    }

    if (!admin.phone || admin.phone === '') {
      const passwordHash = await hashPassword('admin123')
      await dbRaw.$runCommandRaw({
        update: 'users',
        updates: [
          {
            q: { _id: admin._id },
            u: { $set: { phone: '773178684', passwordHash, status: 'active' } },
          },
        ],
      })
      console.log('[migration] Migrated legacy admin to phone=773178684 password=admin123 (raw)')
      return
    }

    // Admin has a custom phone — leave it alone (intentional customization).
    return
  } catch (e) {
    // Raw path unavailable (SQLite) or failed — fall back to Prisma version.
    console.error('migrateAdminToPhone raw path failed, falling back to Prisma:', e)
    await migrateAdminToPhonePrisma()
  }
}

async function migrateAdminToPhonePrisma() {
  try {
    // Rule 1: official admin already exists?
    // Use findFirst (not findUnique) because MongoDB may not have a unique
    // index on `phone` yet (prisma db push hasn't been run in production).
    const official = await db.user.findFirst({ where: { phone: '773178684' } })
    if (official) {
      // Already migrated. DO NOT touch the password — the admin may have
      // changed it intentionally via the Admin Settings panel, and resetting
      // it back to admin123 would lock them out of their new password.
      return
    }

    // Find any existing admin account
    const admin = await db.user.findFirst({ where: { role: 'admin' } })

    if (!admin) {
      // Rule 2: no admin at all — create the official one
      const passwordHash = await hashPassword('admin123')
      await db.user.create({
        data: {
          phone: '773178684',
          email: 'admin@dexto.local',
          name: 'Super Admin',
          passwordHash,
          referralCode: 'ADMIN2026',
          role: 'admin',
          status: 'active',
          balance: 0,
          language: 'ar',
          theme: 'dark',
        },
      })
      console.log('[migration] Created official admin: phone=773178684 password=admin123')
      return
    }

    // Rule 3: legacy admin with no phone (or empty phone) — migrate to phone + reset password
    if (!admin.phone || admin.phone === '') {
      const passwordHash = await hashPassword('admin123')
      // Use raw update to avoid Prisma's strict type checking on legacy docs
      try {
        await (db as any).$runCommandRaw({
          update: 'users',
          updates: [
            {
              q: { _id: (admin as any).id ?? (admin as any)._id },
              u: {
                $set: {
                  phone: '773178684',
                  passwordHash,
                },
              },
            },
          ],
        })
        console.log('[migration] Migrated existing admin to phone=773178684 password=admin123 (raw update)')
      } catch (rawErr) {
        // Fallback to Prisma
        await db.user.update({
          where: { id: admin.id },
          data: {
            phone: '773178684',
            passwordHash,
          },
        })
        console.log('[migration] Migrated existing admin to phone=773178684 password=admin123 (prisma update)')
      }
      return
    }

    // Rule 4: admin has a different phone — leave it alone
    // (user has intentionally customized the admin account)
    console.log('[migration] Admin has custom phone:', admin.phone, '— skipping migration')
  } catch (e) {
    console.error('migrateAdminToPhone error:', e)
    // Re-throw so ensureSeed doesn't mark as seeded
    throw e
  }
}

/**
 * Force-create or force-reset the official admin account.
 * This is the nuclear option — called from the login function when the user
 * tries to log in with 773178684 / admin123 and it fails.
 *
 * Uses raw MongoDB commands to bypass Prisma's type validation, which is
 * necessary because legacy documents may have inconsistent field types.
 */
async function forceResetOfficialAdmin() {
  const passwordHash = await hashPassword('admin123')

  // 1. Check if official admin already exists (via raw command)
  const findResult: any = await (db as any).$runCommandRaw({
    find: 'users',
    filter: { phone: '773178684' },
    projection: { _id: 1, phone: 1, role: 1, status: 1 },
    limit: 1,
  })
  const official = findResult?.cursor?.firstBatch?.[0]

  if (official) {
    // Reset password + ensure status is active (via raw command)
    await (db as any).$runCommandRaw({
      update: 'users',
      updates: [
        {
          q: { _id: official._id },
          u: {
            $set: {
              passwordHash,
              status: 'active',
            },
          },
        },
      ],
    })
    console.log('[force-reset] Reset password for existing official admin (raw update)')
    return
  }

  // 2. Find any existing admin and convert to official (via raw command)
  const findAdminResult: any = await (db as any).$runCommandRaw({
    find: 'users',
    filter: { role: 'admin' },
    projection: { _id: 1, phone: 1 },
    limit: 1,
  })
  const admin = findAdminResult?.cursor?.firstBatch?.[0]

  if (admin) {
    await (db as any).$runCommandRaw({
      update: 'users',
      updates: [
        {
          q: { _id: admin._id },
          u: {
            $set: {
              phone: '773178684',
              passwordHash,
              status: 'active',
            },
          },
        },
      ],
    })
    console.log('[force-reset] Converted existing admin to official (raw update)')
    return
  }

  // 3. No admin at all — create one via Prisma (fresh document, no type issues)
  await db.user.create({
    data: {
      phone: '773178684',
      email: 'admin@dexto.local',
      name: 'Super Admin',
      passwordHash,
      referralCode: 'ADMIN2026',
      role: 'admin',
      status: 'active',
      balance: 0,
      language: 'ar',
      theme: 'dark',
    },
  })
  console.log('[force-reset] Created official admin from scratch')
}

// POST /api/auth
export async function POST(req: NextRequest) {
  await ensureSeed()
  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
  }
  const { action } = body || {}

  try {
    if (action === 'login') {
      return await login(req, body)
    } else if (action === 'register') {
      return await register(req, body)
    } else if (action === 'logout') {
      return logout()
    }
  } catch (e) {
    // Never leak an HTML 500 page — the client calls res.json() on this
    // endpoint and an HTML error page makes the failure invisible/confusing.
    console.error('[auth] POST failed:', e)
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}

// GET /api/auth - get current user
export async function GET(req: NextRequest) {
  await ensureSeed()
  const payload = await getCurrentUser()
  if (!payload) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401 })
  }

  let user: any
  try {
    // Raw fallback included: if Prisma throws on a legacy document, the
    // old code returned an HTML 500 here and the app bounced a perfectly
    // logged-in user back to the login screen on every page load.
    user = await findUserById(payload.userId)
  } catch (e) {
    console.error('[auth] GET current user failed:', e)
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
  if (!user) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 })
  }

  return NextResponse.json({
    user: {
      id: user.id,
      // Primary identifier is now the phone number
      phone: user.phone,
      email: user.email,
      name: user.name,
      role: user.role,
      // allowedTabs controls which admin tabs a sub-admin can see.
      // NULL/empty = full access (primary admin). Comma-separated string otherwise.
      allowedTabs: user.allowedTabs ?? null,
      balance: user.balance,
      totalInvested: user.totalInvested,
      totalProfit: user.totalProfit,
      todayProfit: user.todayProfit,
      monthProfit: user.monthProfit,
      referralProfit: user.referralProfit,
      language: user.language,
      theme: user.theme,
      referralCode: user.referralCode,
      status: user.status,
      avatar: user.avatar,
    },
  })
}

async function login(req: NextRequest, body: any) {
  const { phone, password } = body
  if (!phone || !password) {
    return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
  }
  // Passwords must reach bcrypt as strings (a numeric JSON value would
  // otherwise throw inside compare and could surface as a 500).
  const passwordStr = String(password)

  const normalizedPhone = normalizePhone(phone)
  if (!isValidPhone(normalizedPhone)) {
    return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 })
  }

  // Try every known stored format of this number (canonical, +967 legacy,
  // leading-zero legacy) so existing accounts keep working regardless of
  // which format was used at registration. Raw-Mongo fallback inside
  // findUserByPhone keeps login working on legacy databases where Prisma
  // reads throw on documents with phone=null.
  let user: any
  try {
    user = await findUserByPhone(normalizedPhone)
  } catch (e) {
    console.error('[login] User lookup failed:', e)
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }

  // NOTE: We intentionally do NOT have a "force reset" fallback here.
  // Previously, if login with 773178684 failed, we would force-reset the
  // password to admin123. But this meant the primary admin could NEVER
  // change their password — every failed login attempt would reset it.
  // Now the password is only changed via the Admin Settings panel.

  if (!user) {
    return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 })
  }

  // Legacy documents may have no status field at all — treat missing as
  // active; only an explicit non-active status (suspended/deleted) blocks.
  if (user.status && user.status !== 'active') {
    return NextResponse.json({ error: 'account_suspended' }, { status: 403 })
  }

  const valid = await comparePassword(passwordStr, user.passwordHash)
  if (!valid) {
    return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 })
  }

  const token = signToken({
    userId: user.id,
    phone: user.phone,
    email: user.email,
    role: user.role,
  })
  await setAuthCookie(token)

  // Update lastLoginAt via raw command to avoid Prisma's strict id matching
  // (legacy MongoDB documents may have _id types that Prisma can't update by id)
  try {
    await (db as any).$runCommandRaw({
      update: 'users',
      updates: [
        {
          q: { _id: (user as any).id ?? (user as any)._id },
          u: { $set: { lastLoginAt: { $date: new Date().toISOString() } } },
        },
      ],
    })
  } catch (rawErr) {
    console.error('[login] Failed to update lastLoginAt:', rawErr)
    // Don't fail the login just because we couldn't update the timestamp
  }

  // Create activity log via raw command (same reason)
  try {
    await (db as any).$runCommandRaw({
      insert: 'activity_logs',
      documents: [
        {
          userId: (user as any).id ?? (user as any)._id,
          action: 'login',
          ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
          userAgent: req.headers.get('user-agent') || 'unknown',
          createdAt: { $date: new Date().toISOString() },
          updatedAt: { $date: new Date().toISOString() },
        },
      ],
    })
  } catch (rawErr) {
    console.error('[login] Failed to create activity log:', rawErr)
    // Don't fail the login
  }

  // Create daily login task completion (wrapped in try/catch to not fail login)
  try {
    await createDailyLoginTask(user.id)
  } catch (e) {
    console.error('[login] createDailyLoginTask failed (non-fatal):', e)
  }

  return NextResponse.json({
    user: {
      id: user.id,
      phone: user.phone,
      email: user.email,
      name: user.name,
      role: user.role,
      allowedTabs: user.allowedTabs ?? null,
      balance: user.balance,
      totalInvested: user.totalInvested,
      totalProfit: user.totalProfit,
      todayProfit: user.todayProfit,
      monthProfit: user.monthProfit,
      referralProfit: user.referralProfit,
      language: user.language,
      theme: user.theme,
      referralCode: user.referralCode,
      status: user.status,
    },
  })
}

async function register(req: NextRequest, body: any) {
  const { name, phone, password, referralCode, agreeToTerms } = body

  if (!name || !phone || !password) {
    return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
  }
  if (!agreeToTerms) {
    return NextResponse.json({ error: 'must_agree_terms' }, { status: 400 })
  }
  const passwordStr = String(password)
  if (passwordStr.length < 6) {
    return NextResponse.json({ error: 'password_too_short' }, { status: 400 })
  }

  const normalizedPhone = normalizePhone(phone)
  if (!isValidPhone(normalizedPhone)) {
    return NextResponse.json({ error: 'invalid_phone' }, { status: 400 })
  }

  // Check every stored format of this number — otherwise the same person
  // could register twice ("773…" and "+967773…") and then not know which
  // account/format to log in with.
  let existing: any
  try {
    existing = await findUserByPhone(normalizedPhone)
  } catch (e) {
    console.error('[register] User lookup failed:', e)
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
  if (existing) {
    return NextResponse.json({ error: 'phone_exists' }, { status: 409 })
  }

  // Find referrer if code provided
  if (referralCode) {
    const referrer = await db.user.findFirst({ where: { referralCode } })
    if (!referrer) {
      return NextResponse.json({ error: 'invalid_referral_code' }, { status: 400 })
    }
  }

  const passwordHash = await hashPassword(passwordStr)
  const newReferralCode = generateReferralCode(name)

  // Generate a unique placeholder email to satisfy the legacy unique index
  // on `email` in MongoDB. Without this, creating two users with email=null
  // throws P2002 'Unique constraint failed on users_email_key'.
  // Format: user_<phone>@dexto.local — guaranteed unique because phone is unique.
  const placeholderEmail = `user_${normalizedPhone}@dexto.local`

  const user = await db.user.create({
    data: {
      phone: normalizedPhone,
      email: placeholderEmail,
      name,
      passwordHash,
      referralCode: newReferralCode,
      referredBy: referralCode || null,
      role: 'user',
      status: 'active',
      balance: 0,
      language: 'ar',
      theme: 'dark',
    },
  })

  // Create welcome notification
  await db.notification.create({
    data: {
      userId: user.id,
      type: 'system',
      title: 'Welcome to the platform!',
      titleAr: 'مرحباً بك في المنصة!',
      message: 'Your account has been created. Start mining to earn profits.',
      messageAr: 'تم إنشاء حسابك. ابدأ التعدين لكسب الأرباح.',
    },
  })

  // Notify all admins about new user registration
  await notifyAdmins({
    type: 'system',
    title: 'New User Registered',
    titleAr: 'تسجيل مستخدم جديد',
    message: `New user: ${name} (phone: ${normalizedPhone})${referralCode ? ` via referral: ${referralCode}` : ''}`,
    messageAr: `مستخدم جديد: ${name} (رقم: ${normalizedPhone})${referralCode ? ` عبر إحالة: ${referralCode}` : ''}`,
  })

  await db.activityLog.create({
    data: {
      userId: user.id,
      action: 'register',
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    },
  })

  const token = signToken({
    userId: user.id,
    phone: user.phone,
    email: user.email,
    role: user.role,
  })
  await setAuthCookie(token)

  return NextResponse.json({
    user: {
      id: user.id,
      phone: user.phone,
      email: user.email,
      name: user.name,
      role: user.role,
      balance: user.balance,
      language: user.language,
      referralCode: user.referralCode,
      status: user.status,
    },
  })
}

async function logout() {
  await clearAuthCookie()
  return NextResponse.json({ success: true })
}

async function createDailyLoginTask(userId: string) {
  try {
    const task = await db.task.findFirst({ where: { type: 'daily_login', isActive: true } })
    if (!task) return

    // Check if already completed today
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    const existing = await db.userTask.findFirst({
      where: {
        userId,
        taskId: task.id,
        createdAt: { gte: today, lt: tomorrow },
      },
    })
    if (existing) return

    // Create completed daily login task
    await db.userTask.create({
      data: {
        userId,
        taskId: task.id,
        status: 'completed',
        completedAt: new Date(),
        rewardAmount: task.rewardAmount,
        rewardPoints: task.rewardPoints,
      },
    })

    // Auto-credit reward
    await db.user.update({
      where: { id: userId },
      data: { balance: { increment: task.rewardAmount } },
    })

    await db.transaction.create({
      data: {
        userId,
        type: 'task_reward',
        amount: task.rewardAmount,
        description: `Daily login reward`,
        reference: task.id,
      },
    })

    await db.notification.create({
      data: {
        userId,
        type: 'task',
        title: 'Daily Login Reward!',
        titleAr: 'مكافأة تسجيل الدخول اليومي!',
        message: `You earned ${task.rewardAmount} USDT for daily login`,
        messageAr: `لقد ربحت ${task.rewardAmount} USDT لتسجيل الدخول اليومي`,
      },
    })
  } catch (e) {
    console.error('Error creating daily login task:', e)
  }
}
