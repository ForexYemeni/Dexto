'use client'

import { Eye, EyeOff, Mail, Lock, User, Phone, Gift, ShieldCheck, Sparkles, TrendingUp, Globe, Moon, Sun, ArrowRight, ArrowLeft, CheckCircle2, Loader2, Bitcoin } from 'lucide-react'
import { useState } from 'react'

export function Field({
  icon,
  placeholder,
  value,
  onChange,
  error,
  type = 'text',
  isRTL = false,
}: {
  icon: React.ReactNode
  placeholder: string
  value: string
  onChange: (v: string) => void
  error?: string
  type?: string
  isRTL?: boolean
}) {
  return (
    <div>
      <div className="relative group">
        <div className={`absolute top-1/2 -translate-y-1/2 ${isRTL ? 'right-3.5' : 'left-3.5'} text-[#E9CE7A]/50 group-focus-within:text-[#E9CE7A] transition-colors duration-300 pointer-events-none`}>
          {icon}
        </div>
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full bg-white/[0.04] backdrop-blur-md border ${error ? 'border-red-500/60' : 'border-[#D4AF37]/20 group-hover:border-[#D4AF37]/35'} rounded-2xl py-3.5 ${isRTL ? 'pr-11 pl-4' : 'pl-11 pr-4'} text-[#F4EDDD] placeholder:text-[#A79B83]/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] focus:outline-none focus:border-[#D4AF37]/70 focus:bg-[#D4AF37]/[0.06] focus:ring-4 focus:ring-[#D4AF37]/15 transition-all duration-300`}
        />
      </div>
      {error && <p className="text-xs text-red-400 mt-1.5">{error}</p>}
    </div>
  )
}

export { Eye, EyeOff, Mail, Lock, User, Phone, Gift, ShieldCheck, Sparkles, TrendingUp, Globe, Moon, Sun, ArrowRight, ArrowLeft, CheckCircle2, Loader2, Bitcoin }
