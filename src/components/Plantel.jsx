import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { cargarJugadores } from '../lib/offline'
import Importar from './Importar'

const VACIO = { nombre: '', apellido: '', puesto: '', linea: 'FW', division: '', email: '', activo: true }

export default function Plantel({ puedeEditar }) {
  const [jugadores, setJugadores] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState(null)
  const [importando, setImportando] = useState(false)
  const [verInactivos, setVerInactivos] = useState(false)

  const recargar = () => cargarJugadores().then(({ data }) => setJugadores(data)).catch(() => setJugadores([]))
  useEffect(() => { recargar() }, [])

  const divisiones = useMemo(() => [...new Set((jugadores || []).map((j) => j.division))].sort(), [jugadores])
  const lista = useMemo(() => {
    const q = busqueda.toLowerCase()
    return (jugadores || []).filter((j) => (verInactivos || j.activo) &&
      `${j.nombre} ${j.apellido} ${j.puesto || ''} ${j.division}`.toLowerCase().includes(q))
  }, [jugadores, busqueda, verInactivos])

  if (!jugadores) return <p className="centro">Cargando…</p>
  if (importando) return <Importar existentes={jugadores} divisiones={divisiones}
    alTerminar={() => { setImportando(false); recargar() }} />
  if (editando) return <Ficha jugador={editando} divisiones={divisiones}
    alTerminar={(cambio) => { setEditando(null); if (cambio) recargar() }} />

  return (
    <section>
      {puedeEditar && (
        <div className="acciones">
          <button className="btn" onClick={() => setEditando(VACIO)}>+ Jugador</button>
          <button className="btn secundario" onClick={() => setImportando(true)}>Importar Excel / CSV</button>
        </div>
      )}
      <div className="filtros">
        <input type="search" placeholder="Buscar…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>
      <p className="sub">
        {lista.length} jugadores ·{' '}
        <label className="check"><input type="checkbox" checked={verInactivos}
          onChange={(e) => setVerInactivos(e.target.checked)} /> ver inactivos</label>
      </p>
      <ul className="lista">
        {lista.map((j) => (
          <li key={j.id} className={j.activo ? '' : 'inactivo'} onClick={() => puedeEditar && setEditando(j)}>
            <div className="jugador">
              <strong>{j.apellido}, {j.nombre}</strong>
              <small><span className={`chip ${j.linea}`}>{j.linea}</span> {j.puesto || ''} · {j.division}</small>
            </div>
            {puedeEditar && <span className="flecha">›</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Ficha({ jugador, divisiones, alTerminar }) {
  const [f, setF] = useState({ ...jugador, puesto: jugador.puesto || '', email: jugador.email || '' })
  const [msg, setMsg] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const guardar = async (e) => {
    e.preventDefault()
    const datos = {
      nombre: f.nombre.trim(), apellido: f.apellido.trim(), puesto: f.puesto.trim() || null,
      linea: f.linea, division: f.division.trim(), email: f.email.trim().toLowerCase() || null, activo: f.activo,
    }
    const { error } = f.id
      ? await supabase.from('jugadores').update(datos).eq('id', f.id)
      : await supabase.from('jugadores').insert(datos)
    if (error) return setMsg(error.code === '23505' ? 'Ese email ya está en otro jugador.' : error.message)
    alTerminar(true)
  }

  const borrar = async () => {
    if (!confirm('¿Borrar este jugador y toda su asistencia? Si solo dejó el club, mejor desmarcá "Activo".')) return
    const { error } = await supabase.from('jugadores').delete().eq('id', f.id)
    if (error) return setMsg(error.message)
    alTerminar(true)
  }

  return (
    <form className="ficha" onSubmit={guardar}>
      <h2>{f.id ? 'Editar jugador' : 'Nuevo jugador'}</h2>
      <label>Nombre<input required value={f.nombre} onChange={set('nombre')} /></label>
      <label>Apellido<input required value={f.apellido} onChange={set('apellido')} /></label>
      <label>Puesto<input value={f.puesto} onChange={set('puesto')} placeholder="Pilar, Apertura, 9…" /></label>
      <label>Línea
        <div className="segmentado">
          {['FW', 'BK'].map((l) => (
            <button type="button" key={l} className={f.linea === l ? 'on' : ''} onClick={() => setF({ ...f, linea: l })}>{l}</button>
          ))}
        </div>
      </label>
      <label>División<input required list="divisiones" value={f.division} onChange={set('division')} /></label>
      <datalist id="divisiones">{divisiones.map((d) => <option key={d} value={d} />)}</datalist>
      <label>Email (opcional, para que el jugador entre a la app)
        <input type="email" value={f.email} onChange={set('email')} />
      </label>
      <label className="check"><input type="checkbox" checked={f.activo} onChange={set('activo')} /> Activo</label>
      {msg && <p className="error">{msg}</p>}
      <div className="acciones">
        <button className="btn">Guardar</button>
        <button type="button" className="btn secundario" onClick={() => alTerminar(false)}>Cancelar</button>
      </div>
      {f.id && <button type="button" className="link peligro" onClick={borrar}>Borrar jugador</button>}
    </form>
  )
}
