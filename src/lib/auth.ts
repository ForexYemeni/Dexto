import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { cookies } from 'next/headers'

const JWT_SECRET = process.env.JWT_SECRET || 'crypto-mining-platform-2026-super-secret-key-change-in-production'
const JWT_EXPIRES_IN = '7d'
const COOKIE_NAME = 'cmip_token'

export interface JwtPayload {
  userId: string
  phone: string
  email?: string | null
  role: string
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  // Guard against missing/invalid hashes (legacy users may have null/empty
  // passwordHash). bcrypt.compare throws on null/undefined — return false
  // instead of crashing the login request with a 500 error.
  if (!hash || typeof hash !== 'string') return false
  try {
    return await bcrypt.compare(password, hash)
  } catch {
    return false
  }
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload
  } catch {
    return null
  }
}

export async function setAuthCookie(token: string) {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: '/',
  })
}

export async function clearAuthCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_NAME)
}

export async function getAuthToken(): Promise<string | undefined> {
  const cookieStore = await cookies()
  return cookieStore.get(COOKIE_NAME)?.value
}

export async function getCurrentUser() {
  const token = await getAuthToken()
  if (!token) return null
  const payload = verifyToken(token)
  if (!payload) return null
  return payload
}

export function generateReferralCode(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase().padEnd(4, 'X')
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `${base}${random}`
}

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩' // ٠١٢٣… (U+0660–U+0669)
const EXTENDED_ARABIC_INDIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹' // ۰۱۲۳… (U+06F0–U+06F9)

/**
 * Convert Arabic-Indic (٠١٢٣) and Extended Arabic-Indic (۰۱۲۳) digits to
 * Western digits (0123). Arabic keyboards often produce these characters,
 * and `/\d/` in JavaScript only matches ASCII 0-9 — so a phone typed with
 * an Arabic keyboard would otherwise be stripped to an empty string and
 * login would always fail with "invalid credentials".
 */
export function toEnglishDigits(input: string): string {
  return (input || '')
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(EXTENDED_ARABIC_INDIC_DIGITS.indexOf(d)))
}

/**
 * Normalize a phone number to its canonical stored form.
 *
 * All of the following Yemeni formats map to the same canonical number
 * (e.g. "773178684"):
 *   "773178684" · "+967773178684" · "967773178684" · "00967773178684"
 *   "0773178684" · "٧٧٣١٧٨٦٨٤" (Arabic digits) · "773 178 684"
 *
 * Previously this only stripped non-digits, so "+967773178684" became
 * "967773178684" and never matched the stored "773178684" — a very common
 * cause of login failure.
 */
export function normalizePhone(input: string): string {
  let digits = toEnglishDigits(input || '').replace(/[^\d]/g, '')

  if (digits.startsWith('00967') && digits.length === 14) {
    // International format with 00 prefix: 00967 + 9-digit number
    digits = digits.slice(5)
  } else if (digits.startsWith('967') && digits.length === 12) {
    // International format with country code: 967 + 9-digit number
    digits = digits.slice(3)
  } else if (digits.startsWith('0') && digits.length === 10) {
    // Local format with trunk zero: 0 + 9-digit number
    digits = digits.slice(1)
  }

  return digits
}

/**
 * All stored forms a phone number might legitimately be found under.
 * Used for LOOKUP (login / duplicate checks) so accounts created before
 * canonical normalization existed (e.g. stored as "967773178684" or
 * "0773178684") can still sign in. New accounts are stored canonically
 * via normalizePhone().
 */
export function phoneLookupVariants(input: string): string[] {
  const canonical = normalizePhone(input)
  const raw = toEnglishDigits(input || '').replace(/[^\d]/g, '')
  const variants = [canonical, raw]
  if (canonical.length === 9) {
    variants.push(`967${canonical}`, `0${canonical}`)
  }
  return [...new Set(variants.filter(Boolean))]
}

/**
 * Validate that a phone number looks reasonable.
 * Accepts 6-15 digits after normalization (Arabic digits and country
 * codes are handled by normalizePhone first).
 */
export function isValidPhone(input: string): boolean {
  const digits = normalizePhone(input)
  return /^\d{6,15}$/.test(digits)
}
