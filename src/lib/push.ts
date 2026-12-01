/**
 * Web Push client — browser side only.
 *
 * The VAPID *public* key comes from `VITE_VAPID_PUBLIC_KEY` (a public
 * key, safe to ship in the bundle). The private key stays on the server
 * and is never referenced here. If the public key is unset, subscribing
 * honestly reports "not configured" instead of failing obscurely.
 *
 * The subscription is POSTed to the Worker at /api/v1/push/subscriptions
 * (auth required). If the Worker has not implemented push yet it answers
 * 501 — that is surfaced as-is, not hidden. Unsubscribing also DELETEs
 * the subscription server-side when an endpoint is known.
 */

import { api, ApiError } from './api'

const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? ''

export interface PushResult {
  ok: boolean
  /** Human-readable reason when ok is false. */
  error?: string
  subscription?: PushSubscription | null
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const output = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i++) output[i] = rawData.charCodeAt(i)
  return output
}

/** True when a VAPID public key is configured (the key itself is public). */
export function isPushConfigured(): boolean {
  return VAPID_PUBLIC_KEY.length > 0
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window &&
    window.isSecureContext
  )
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null
  try {
    return (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js'))
  } catch {
    return null
  }
}

export async function getPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null
  const reg = await getRegistration()
  if (!reg) return null
  try {
    return await reg.pushManager.getSubscription()
  } catch {
    return null
  }
}

export async function subscribePush(): Promise<PushResult> {
  if (!VAPID_PUBLIC_KEY) {
    return { ok: false, error: 'Push not configured — VAPID public key is not set.' }
  }
  if (!isPushSupported()) {
    return { ok: false, error: 'Push notifications are not supported in this browser.' }
  }
  let permission: NotificationPermission
  try {
    permission = await Notification.requestPermission()
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not ask for notification permission.' }
  }
  if (permission !== 'granted') {
    return { ok: false, error: 'Notification permission was not granted.' }
  }
  const reg = await getRegistration()
  if (!reg) {
    return { ok: false, error: 'Could not register the service worker.' }
  }
  let subscription: PushSubscription
  try {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Push subscription failed.' }
  }
  try {
    await api.push.subscribe(subscription.toJSON())
  } catch (err) {
    // The browser subscription exists but the server did not store it —
    // roll it back so we never claim to be subscribed when we are not.
    try {
      await subscription.unsubscribe()
    } catch {
      /* already gone */
    }
    if (err instanceof ApiError && err.status === 501) {
      return { ok: false, error: 'Push subscriptions are not available on the server yet (HTTP 501).' }
    }
    return {
      ok: false,
      error: err instanceof ApiError ? `Server rejected the subscription (HTTP ${err.status}).` : 'Could not save the subscription on the server.',
    }
  }
  return { ok: true, subscription }
}

export async function unsubscribePush(): Promise<PushResult> {
  const subscription = await getPushSubscription()
  if (!subscription) return { ok: true, subscription: null }
  const endpoint = subscription.endpoint
  let ok = true
  try {
    ok = await subscription.unsubscribe()
  } catch {
    ok = false
  }
  if (endpoint) {
    try {
      await api.push.unsubscribe(endpoint)
    } catch {
      /* server-side removal is best-effort — the browser subscription is gone */
    }
  }
  return { ok, subscription: null }
}
