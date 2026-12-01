import { describe, expect, it } from 'vitest'
import {
  DEMO_CREDENTIALS,
  cx,
  daysAgo,
  extractHashtags,
  formatClock,
  formatDuration,
  hoursAgo,
  initials,
  isValidEmail,
  minutesAgo,
  passwordStrength,
  sha256Hex,
  timeAgo,
  uid,
} from '../src/lib/utils'

describe('cx', () => {
  it('joins truthy class parts and drops falsy ones', () => {
    expect(cx('a', false, null, undefined, 'b')).toBe('a b')
    expect(cx()).toBe('')
  })
})

describe('timeAgo', () => {
  it('says "just now" for under a minute', () => {
    expect(timeAgo(new Date().toISOString())).toBe('just now')
    expect(timeAgo(minutesAgo(0))).toBe('just now')
  })

  it('formats minutes, hours and days', () => {
    expect(timeAgo(minutesAgo(5))).toBe('5m ago')
    expect(timeAgo(minutesAgo(59))).toBe('59m ago')
    expect(timeAgo(hoursAgo(2))).toBe('2h ago')
    expect(timeAgo(hoursAgo(23))).toBe('23h ago')
    expect(timeAgo(daysAgo(3))).toBe('3d ago')
    expect(timeAgo(daysAgo(6))).toBe('6d ago')
  })

  it('falls back to a short date for a week or older', () => {
    // e.g. "Nov 24" — locale short month + day, no year.
    expect(timeAgo(daysAgo(10))).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/)
  })
})

describe('formatClock / formatDuration', () => {
  it('formats a clock time with hour and minute', () => {
    expect(formatClock(new Date().toISOString())).toMatch(/^\d{1,2}:\d{2}/)
  })

  it('formats durations as m:ss', () => {
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(65)).toBe('1:05')
    expect(formatDuration(1240)).toBe('20:40')
    expect(formatDuration(3600)).toBe('60:00')
  })
})

describe('initials', () => {
  it('takes the first letters of the first two words, uppercased', () => {
    expect(initials('Alex Rivers')).toBe('AR')
    expect(initials('Maya Chen')).toBe('MC')
    expect(initials('maya')).toBe('M')
    expect(initials('Ada Byron Lovelace')).toBe('AB')
  })
})

describe('uid / relative-date helpers', () => {
  it('generates unique ids', () => {
    const ids = new Set(Array.from({ length: 100 }, () => uid()))
    expect(ids.size).toBe(100)
  })

  it('orders minutes/hours/days ago in the past', () => {
    const now = Date.now()
    expect(new Date(minutesAgo(5)).getTime()).toBeLessThan(now)
    expect(new Date(daysAgo(1)).getTime()).toBeLessThan(new Date(hoursAgo(1)).getTime())
    expect(new Date(hoursAgo(1)).getTime()).toBeLessThan(new Date(minutesAgo(1)).getTime())
  })
})

describe('passwordStrength', () => {
  it('scores an empty password as Weak', () => {
    expect(passwordStrength('')).toEqual({ score: 0, label: 'Weak' })
  })

  it('scores a short lowercase password as Weak', () => {
    expect(passwordStrength('password').score).toBe(1)
    expect(passwordStrength('password').label).toBe('Weak')
  })

  it('scores Demo1234! as Strong (8 chars, mixed case, digit, symbol)', () => {
    expect(passwordStrength('Demo1234!')).toEqual({ score: 4, label: 'Strong' })
  })

  it('scores a 12+ char mixed password as Excellent', () => {
    expect(passwordStrength('LongerPass123!')).toEqual({ score: 5, label: 'Excellent' })
  })

  it('gives Fair for a mid-strength password', () => {
    expect(passwordStrength('Password1').label).toBe('Fair')
  })
})

describe('isValidEmail', () => {
  it('accepts well-formed addresses', () => {
    expect(isValidEmail('demo@musk.app')).toBe(true)
    expect(isValidEmail('ada.lovelace+test@example.co.uk')).toBe(true)
  })

  it('rejects malformed addresses', () => {
    expect(isValidEmail('')).toBe(false)
    expect(isValidEmail('not-an-email')).toBe(false)
    expect(isValidEmail('a@b')).toBe(false)
    expect(isValidEmail('a@b.c')).toBe(false) // TLD must be 2+ chars
    expect(isValidEmail('a b@c.com')).toBe(false)
    expect(isValidEmail('@example.com')).toBe(false)
  })
})

describe('sha256Hex and the demo credential hashes', () => {
  it('matches the known SHA-256 test vector for the empty string', async () => {
    expect(await sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })

  it('reproduces the stored demo user hash (salted SHA-256, as implemented)', async () => {
    const demo = DEMO_CREDENTIALS.find((c) => c.email === 'demo@musk.app')!
    expect(await sha256Hex('Demo1234!' + demo.salt)).toBe(demo.hash)
  })

  it('reproduces the stored admin hash', async () => {
    const admin = DEMO_CREDENTIALS.find((c) => c.email === 'admin@musk.app')!
    expect(await sha256Hex('Admin1234!' + admin.salt)).toBe(admin.hash)
  })

  it('does not match a wrong password', async () => {
    const demo = DEMO_CREDENTIALS.find((c) => c.email === 'demo@musk.app')!
    expect(await sha256Hex('Wrong1234!' + demo.salt)).not.toBe(demo.hash)
  })
})

describe('extractHashtags', () => {
  it('extracts tags lowercased without the #', () => {
    expect(extractHashtags('Golden hour in Lisbon #Photography #Lisbon')).toEqual(['photography', 'lisbon'])
  })

  it('keeps every occurrence in order so callers can count frequencies', () => {
    expect(extractHashtags('#AI is great #ai #AI')).toEqual(['ai', 'ai', 'ai'])
  })

  it('accepts unicode letters, numbers, underscores and hyphens', () => {
    expect(extractHashtags('#café-2026 #design_systems #a1')).toEqual(['café-2026', 'design_systems', 'a1'])
  })

  it('returns an empty array when there are no hashtags', () => {
    expect(extractHashtags('No tags here at all')).toEqual([])
    expect(extractHashtags('')).toEqual([])
  })

  it('does not treat a bare # or # followed by punctuation as a tag', () => {
    expect(extractHashtags('# and ## and #!')).toEqual([])
  })
})
