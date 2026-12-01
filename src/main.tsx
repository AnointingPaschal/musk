import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { StoreProvider } from './lib/store'
import { useUiStore } from './lib/uiStore'
import './index.css'

// Probe the Worker once at app start (only when a Worker URL is
// configured — otherwise apiStatus stays 'demo', the honest default).
// A failed probe marks the API 'offline'; pages then use demo data and
// say so instead of pretending live data is live.
void useUiStore.getState().probeApiStatus()

// Register the Web Push service worker only in a secure context.
// A failed registration is ignored silently — push is optional and
// must never toast an error at the user.
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js').catch(() => {
    /* push unavailable — the app works fully without it */
  })
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Reads go through the demo wrappers in src/lib/api.ts; one retry
      // is enough for a transient failure, and data is refetched when
      // the query key's state signature changes (see src/lib/queries.ts).
      retry: 1,
      staleTime: 30_000,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <StoreProvider>
          <App />
        </StoreProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)
