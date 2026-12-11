import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
// Importing the asset module puts the sample media (four pictures, eight
// graceful lady clips) into the production bundle; the screens resolve their
// URLs through it.
import './content/assets'

const container = document.getElementById('root')
if (!container) {
  throw new Error('Missing #root element')
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
