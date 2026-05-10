import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext'
import { SolanaProvider } from './context/SolanaProvider'
import { Buffer } from 'buffer'
import './index.css'

globalThis.Buffer = globalThis.Buffer || Buffer
if (typeof window !== 'undefined') {
  window.Buffer = window.Buffer || Buffer
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SolanaProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </SolanaProvider>
  </React.StrictMode>,
)
