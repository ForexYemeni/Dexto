import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser, hashPassword, comparePassword } from '@/lib/auth'

// POST /api/auth/change-password
export async function POST(req: NextRequest) {
  const payload = await getCurrentUser()
  if (!payload) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401 })
  }

  const body = await req.json().catch(() => ({} as any))
  const currentPassword = body.currentPassword != null ? String(body.currentPassword) : ''
  const newPassword = body.newPassword != null ? String(body.newPassword) : ''

  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
  }

  if (newPassword.length < 6) {
    return NextResponse.json({ error: 'password_too_short' }, { status: 400 })
  }

  if (currentPassword === newPassword) {
    return NextResponse.json({ error: 'same_password' }, { status: 400 })
  }

  // Find user (raw fallback for legacy documents Prisma reads may throw on)
  let user: any = null
  try {
    user = await db.user.findUnique({ where: { id: payload.userId } })
  } catch {
    try {
      const res: any = await (db as any).$runCommandRaw({
        find: 'users',
        filter: { _id: payload.userId },
        limit: 1,
      })
      user = res?.cursor?.firstBatch?.[0] ?? null
    } catch (e) {
      console.error('[change-password] user lookup failed:', e)
      return NextResponse.json({ error: 'server_error' }, { status: 500 })
    }
  }
  if (!user) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 })
  }

  // Verify current password (comparePassword is null-hash safe)
  const valid = await comparePassword(currentPassword, user.passwordHash)
  if (!valid) {
    return NextResponse.json({ error: 'current_password_wrong' }, { status: 400 })
  }

  // Hash and save new password (raw fallback for legacy documents)
  const passwordHash = await hashPassword(newPassword)
  try {
    await db.user.update({
      where: { id: user.id ?? payload.userId },
      data: { passwordHash },
    })
  } catch {
    await (db as any).$runCommandRaw({
      update: 'users',
      updates: [
        {
          q: { _id: user._id ?? user.id ?? payload.userId },
          u: { $set: { passwordHash } },
        },
      ],
    })
  }

  // Log security event (non-fatal)
  try {
    await db.securityLog.create({
      data: {
        userId: user.id ?? payload.userId,
        eventType: 'password_change',
        details: 'Password changed from profile settings',
      },
    })
  } catch (e) {
    console.error('[change-password] security log failed (non-fatal):', e)
  }

  return NextResponse.json({ success: true, message: 'Password changed successfully' })
}
