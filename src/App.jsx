import { useEffect, useState } from 'react'
import { supabase, configurado, ROLES } from './lib/supabase'
import { alCambiarPendientes, sincronizar } from './lib/offline'
import { CLUB } from './club.config'
import Login from './components/Login'
import Asistencia from './components/Asistencia'
import Plantel from './components/Plantel'
import Usuarios from './components/Usuarios'
import MiAsistencia from './components/MiAsistencia'

const K_PERFIL = 'perfil'

export default function App() {
  const [sesion, setSesion] = useState(undefined)
  const [perfil, setPerfil] = useState(() => JSON.parse(localStorage.getItem(K_PERFIL) || 'null'))
  const [tab, setTab] = useState('asistencia')
  const [pend, setPend] = useState(0)
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    if (!configurado) return
    supabase.auth.getSession().then(({ data }) => setSesion(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s))
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    const quitar = alCambiarPendientes(setPend)
    return () => { sub.subscription.unsubscribe(); quitar()
      window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  useEffect(() => {
    if (!sesion) return
    supabase.from('perfiles').select('id,email,nombre,rol').eq('id', sesion.user.id).single()
      .then(({ data }) => {
        if (data) { setPerfil(data); localStorage.setItem(K_PERFIL, JSON.stringify(data)) }
      })
    sincronizar()
  }, [sesion])

  if (!configurado) return <div className="centro"><p>Falta configurar Supabase (ver README).</p></div>
  if (sesion === undefined) return <div className="centro"><img src="/escudo.png" className="escudo-grande" alt="" /></div>
  if (!sesion) return <Login />

  const p = perfil?.id === sesion.user.id ? perfil : null
  const esStaff = p && p.rol !== 'jugador'
  const esManager = p?.rol === 'manager'

  const salir = async () => {
    if (pend > 0 && !confirm(`Hay ${pend} marcas sin subir. Si salís se pierden. ¿Salir igual?`)) return
    localStorage.removeItem(K_PERFIL)
    await supabase.auth.signOut()
  }

  const tabs = esStaff
    ? [['asistencia', 'Asistencia'], ['plantel', 'Plantel'], ...(esManager ? [['usuarios', 'Usuarios']] : [])]
    : []

  return (
    <div className="app">
      <header className="encabezado">
        <img src="/escudo.png" alt="" className="escudo" />
        <div className="titulo">
          <strong>{CLUB.nombre}</strong>
          <small>{p ? ROLES[p.rol] : '…'}</small>
        </div>
        <span className={`estado ${online ? (pend ? 'pend' : 'ok') : 'off'}`}>
          {!online ? `Sin señal${pend ? ` · ${pend}` : ''}` : pend ? `Subiendo ${pend}…` : 'Al día'}
        </span>
        <button className="link-claro" onClick={salir}>Salir</button>
      </header>

      <main className="contenido">
        {!p && <p className="centro">Cargando…</p>}
        {p && !esStaff && <MiAsistencia perfil={p} />}
        {esStaff && tab === 'asistencia' && <Asistencia puedeMarcar={esManager} />}
        {esStaff && tab === 'plantel' && <Plantel puedeEditar={esManager} />}
        {esManager && tab === 'usuarios' && <Usuarios yo={p} />}
      </main>

      {tabs.length > 1 && (
        <nav className="pestanias">
          {tabs.map(([id, txt]) => (
            <button key={id} className={tab === id ? 'activa' : ''} onClick={() => setTab(id)}>{txt}</button>
          ))}
        </nav>
      )}
    </div>
  )
}
