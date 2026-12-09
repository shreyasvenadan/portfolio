import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Kaleidoscope from './components/Kaleidoscope.tsx'
import { restoreNight } from './lib/night'

restoreNight()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Kaleidoscope />
  </StrictMode>,
)
