import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import YouTube from './components/YouTube.tsx'
import { snapDevelop } from './lib/snap'

// Arriving from the camera on the island, the flash fades as the page
// develops, and the photo it took comes too.
const photo = snapDevelop()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <YouTube photo={photo} />
  </StrictMode>,
)
