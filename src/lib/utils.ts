export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function initials(name: string): string {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
}

/**
 * Extract hashtags from post text, lowercased and without the leading '#'.
 * Uses the same Unicode-aware pattern as Explore/Search so every surface
 * agrees on what counts as a tag (letters, numbers, underscore, hyphen).
 * Returns every occurrence in order, so callers can count frequencies.
 */
export function extractHashtags(text: string): string[] {
  return [...text.matchAll(/#([\p{L}\p{N}_-]+)/gu)].map((m) => m[1].toLowerCase())
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function minutesAgo(n: number): string {
  return new Date(Date.now() - n * 60000).toISOString()
}

export function hoursAgo(n: number): string {
  return new Date(Date.now() - n * 3600000).toISOString()
}

export function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString()
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Demo-mode credential store: salted SHA-256 hashes only — never plaintext. */
export const DEMO_CREDENTIALS: { email: string; salt: string; hash: string; userId: string }[] = [
  {
    email: 'demo@musk.app',
    salt: 'musk-demo-salt',
    hash: '418bca4e347c363e787c42bc6c0aea6aacd74f8f27dfbc24627d7cd44a336bfa',
    userId: 'u-demo',
  },
  {
    email: 'admin@musk.app',
    salt: 'musk-admin-salt',
    hash: '949143f363f3bcc6d43c084b9c99ce5659f52a7598d02c82d43a9f01428d56bc',
    userId: 'u-admin',
  },
]

export function passwordStrength(pw: string): { score: number; label: string } {
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  const label = score <= 1 ? 'Weak' : score <= 3 ? 'Fair' : score === 4 ? 'Strong' : 'Excellent'
  return { score, label }
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = reject
    r.readAsDataURL(file)
  })
}

export function downloadText(filename: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}
