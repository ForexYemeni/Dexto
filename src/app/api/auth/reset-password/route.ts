import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'

// POST /api/auth/reset-password
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({} as any))
  const { token } = body
  const newPassword = body.newPassword != null ? String(body.newPassword) : ''

  if (!token || !newPassword) {
    return NextResponse.json({ error: 'missing_fields' }, { status: 400 })
  }

  if (newPassword.length < 6) {
    return NextResponse.json({ error: 'password_too_short' }, { status: 400 })
  }

  // Find user with this token (raw fallback: legacy documents with
  // phone=null make Prisma reads throw, which previously broke resets).
  let user: any = null
  try {
    user = await db.user.findFirst({
      where: {
        passwordResetToken: token,
        passwordResetExpires: { gt: new Date() },
      },
    })
  } catch {
    try {
      const res: any = await (db as any).$runCommandRaw({
        find: 'users',
        filter: { passwordResetToken: token },
        limit: 1,
      })
      const doc = res?.cursor?.firstBatch?.[0]
      if (doc) {
        const expiresRaw = doc.passwordResetExpires?.$date ?? doc.passwordResetExpires
        const expires = expiresRaw ? new Date(expiresRaw) : null
        if (expires && expires > new Date()) user = doc
      }
    } catch {
      return NextResponse.json({ error: 'server_error' }, { status: 500 })
    }
  }

  if (!user) {
    return NextResponse.json({ error: 'invalid_or_expired_token' }, { status: 400 })
  }

  // Hash new password
  const passwordHash = await hashPassword(newPassword)

  // Update password and clear token (raw fallback for legacy documents)
  try {
    await db.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        passwordResetToken: null,
        passwordResetExpires: null,
      },
    })
  } catch {
    await (db as any).$runCommandRaw({
      update: 'users',
      updates: [
        {
          q: { _id: user._id ?? user.id },
          u: { $set: { passwordHash, passwordResetToken: null, passwordResetExpires: null } },
        },
      ],
    })
  }

  // Log security event (non-fatal)
  try {
    await db.securityLog.create({
      data: {
        userId: user.id ?? user._id?.toString?.() ?? user._id,
        eventType: 'password_reset',
        details: 'Password reset via phone/email token',
      },
    })
  } catch (e) {
    console.error('[reset-password] security log failed (non-fatal):', e)
  }

  return NextResponse.json({ success: true, message: 'Password reset successfully' })
}
