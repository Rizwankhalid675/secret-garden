import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/cormorant-garamond/600-italic.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource-variable/manrope'
import '@fontsource/jetbrains-mono/400.css'
import './styles.css'
import App from './App'

createRoot(document.getElementById('root')!).render(<App />)
