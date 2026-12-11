import { useEffect, useMemo, useState } from 'react'
import { cargarJugadores, cargarAsistencia, marcar } from '../lib/offline'
import { hoy, fechaLarga } from '../lib/fechas'

export default function Asistencia({ puedeMarcar }) {
  const [fecha, setFecha] = useState(hoy())
  const [division, setDivision] = useState(() => localStorage.getItem('division') || '')
  const [jugadores, setJugadores] = useState(null)
  const [marcas, setMarcas] = useState({})
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    cargarJugadores()
      .then(({ data, offline }) => { setJugadores(data.filter((j) => j.activo)); setOffline(offline) })
      .catch(() => setError('No se pudo cargar el plantel. Conectate a internet al menos una vez.'))
  }, [])

  useEffect(() => {
    cargarAsistencia(fecha).then(({ marcas, offline }) => { setMarcas(marcas); setOffline((o) => o || offline) })
  }, [fecha])

  useEffect(() => { localStorage.setItem('division', division) }, [division])

  const divisiones = useMemo(
    () => [...new Set((jugadores || []).map((j) => j.division))].sort(), [jugadores])
  const lista = useMemo(
    () => (jugadores || []).filter((j) => !division || j.division === division), [jugadores, division])

  const r = useMemo(() => {
    const pres = lista.filter((j) => marcas[j.id] === true)
    return {
      total: lista.length,
      presentes: pres.length,
      fw: pres.filter((j) => j.linea === 'FW').length,
      bk: pres.filter((j) => j.linea === 'BK').length,
      fwTotal: lista.filter((j) => j.linea === 'FW').length,
      bkTotal: lista.filter((j) => j.linea === 'BK').length,
      sinMarcar: lista.filter((j) => marcas[j.id] === undefined).length,
    }
  }, [lista, marcas])

  const tocar = (j, valor) => {
    if (!puedeMarcar) return
    const nuevo = marcas[j.id] === valor ? null : valor   // tocar de nuevo = desmarcar
    setMarcas((m) => { const c = { ...m }; if (nuevo === null) delete c[j.id]; else c[j.id] = nuevo; return c })
    marcar(fecha, j.id, nuevo)
  }

  const todosPresentes = () => {
    const faltan = lista.filter((j) => marcas[j.id] === undefined)
    if (!faltan.length || !confirm(`Marcar ${faltan.length} sin marcar como presentes?`)) return
    setMarcas((m) => ({ ...m, ...Object.fromEntries(faltan.map((j) => [j.id, true])) }))
    faltan.forEach((j) => marcar(fecha, j.id, true))
  }

  if (error) return <p className="error">{error}</p>
  if (!jugadores) return <p className="centro">Cargando plantel…</p>

  return (
    <section>
      <div className="resumen">
        <div className="resumen-principal">
          <span className="grande">{r.presentes}</span><span>/ {r.total}</span>
          <small>presentes</small>
        </div>
        <div className="resumen-linea"><b>{r.fw}</b><small>FW / {r.fwTotal}</small></div>
        <div className="resumen-linea"><b>{r.bk}</b><small>BK / {r.bkTotal}</small></div>
      </div>

      <div className="filtros">
        <input type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} />
        <select value={division} onChange={(e) => setDivision(e.target.value)}>
          <option value="">Todas las divisiones</option>
          {divisiones.map((d) => <option key={d}>{d}</option>)}
        </select>
      </div>
      <p className="sub">
        {fechaLarga(fecha)}
        {r.sinMarcar > 0 && ` · ${r.sinMarcar} sin marcar`}
        {offline && ' · datos guardados en el celular'}
      </p>

      {puedeMarcar && r.sinMarcar > 0 && (
        <button className="btn secundario chico" onClick={todosPresentes}>Marcar el resto como presentes</button>
      )}

      {!lista.length && <p className="centro">No hay jugadores cargados{division && ' en esta división'}.</p>}

      <ul className="lista">
        {lista.map((j) => {
          const m = marcas[j.id]
          return (
            <li key={j.id} className={m === true ? 'presente' : m === false ? 'ausente' : ''}>
              <div className="jugador">
                <strong>{j.apellido}, {j.nombre}</strong>
                <small><span className={`chip ${j.linea}`}>{j.linea}</span> {j.puesto || ''}{!division && ` · ${j.division}`}</small>
              </div>
              <div className="marcas">
                <button aria-label="Presente" className={`p ${m === true ? 'on' : ''}`} disabled={!puedeMarcar}
                  onClick={() => tocar(j, true)}>P</button>
                <button aria-label="Ausente" className={`a ${m === false ? 'on' : ''}`} disabled={!puedeMarcar}
                  onClick={() => tocar(j, false)}>A</button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
