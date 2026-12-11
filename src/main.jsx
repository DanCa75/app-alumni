import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CLUB } from './club.config'
import App from './App'
import './styles.css'

const r = document.documentElement.style
r.setProperty('--primario', CLUB.colorPrimario)
r.setProperty('--secundario', CLUB.colorSecundario)
r.setProperty('--sobre-primario', CLUB.colorTextoSobrePrimario)
document.title = CLUB.nombre

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
