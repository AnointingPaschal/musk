/* MUSK service worker — Web Push only.
 *
 * 'push' shows the notification the server sent (title/body from the
 * push payload JSON). 'notificationclick' focuses the open app tab, or
 * opens the app if it is not open. No network calls, no fabricated
 * content: if a push arrives with no usable payload, nothing is shown.
 */

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {}
  }
  const title = typeof data.title === 'string' && data.title ? data.title : null
  const body = typeof data.body === 'string' ? data.body : ''
  if (!title) return
  const options = {
    body,
    icon: '/logo.svg',
    badge: '/logo.svg',
    data: { url: typeof data.url === 'string' && data.url ? data.url : '/' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ('focus' in client) return client.focus()
        }
        if (self.clients.openWindow) return self.clients.openWindow(url)
        return undefined
      }),
  )
})
