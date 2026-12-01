import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { StoreProvider } from './lib/store'
import './index.css'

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
