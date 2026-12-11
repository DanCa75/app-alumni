import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { leerPlantel, claveJugador, descargarPlantilla } from '../lib/importar'

export default function Importar({ existentes, divisiones, alTerminar }) {
  const [division, setDivision] = useState('')
  const [res, setRes] = useState(null)
  const [msg, setMsg] = useState('')
  const [guardando, setGuardando] = useState(false)

  const porClave = Object.fromEntries(existentes.map((j) => [claveJugador(j), j]))

  const elegir = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    setMsg(''); setRes(null)
    try { setRes(await leerPlantel(archivo, division)) } catch (err) { setMsg(err.message) }
  }

  // Si el archivo repite un jugador (mismo nombre y apellido), vale la última fila.
  const validas = [...new Map((res?.filas.filter((f) => !f.error) || []).map((f) => [claveJugador(f), f])).values()]
  const nuevas = validas.filter((f) => !porClave[claveJugador(f)])
  const actualizadas = validas.filter((f) => porClave[claveJugador(f)])

  const importar = async () => {
    setGuardando(true); setMsg('')
    const limpiar = ({ error, ...j }) => j
    // Si una fila no trae email, se conserva el que ya tenía el jugador.
    const upd = actualizadas.map((f) => {
      const ex = porClave[claveJugador(f)]
      return { ...limpiar(f), id: ex.id, email: f.email || ex.email, activo: true }
    })
    const r1 = nuevas.length ? await supabase.from('jugadores').insert(nuevas.map(limpiar)) : {}
    const r2 = upd.length ? await supabase.from('jugadores').upsert(upd) : {}
    setGuardando(false)
    const err = r1.error || r2.error
    if (err) return setMsg(err.code === '23505' ? 'Hay un email repetido en el archivo o ya usado por otro jugador.' : err.message)
    alert(`Listo: ${nuevas.length} nuevos, ${upd.length} actualizados.`)
    alTerminar()
  }

  return (
    <section className="ficha">
      <h2>Importar plantel</h2>
      <p className="sub">
        Excel (.xlsx) o CSV con columnas <b>Nombre, Apellido, Puesto, Línea, División</b> (Email opcional).
        Si falta la línea, la deduzco del puesto (1–8 o pilar, hooker… = FW).{' '}
        <button className="link" onClick={descargarPlantilla}>Descargar plantilla</button>
      </p>
      <label>División para filas que no la traen (opcional)
        <input list="divs" value={division} onChange={(e) => setDivision(e.target.value)} placeholder="Ej: Primera" />
      </label>
      <datalist id="divs">{divisiones.map((d) => <option key={d} value={d} />)}</datalist>
      <label className="btn secundario archivo">
        Elegir archivo
        <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={elegir} hidden />
      </label>
      {msg && <p className="error">{msg}</p>}

      {res && (
        <>
          {res.columnasFaltantes.length > 0 && (
            <p className="aviso">No encontré estas columnas: {res.columnasFaltantes.join(', ')}.
              {res.columnasFaltantes.includes('linea') && ' La línea la deduzco del puesto.'}</p>
          )}
          <p><b>{nuevas.length}</b> nuevos · <b>{actualizadas.length}</b> ya existían (se actualizan) ·{' '}
            <b>{res.filas.length - validas.length}</b> con errores (no se importan)</p>
          <div className="tabla-scroll">
            <table>
              <thead><tr><th>Apellido</th><th>Nombre</th><th>Puesto</th><th>Línea</th><th>División</th><th></th></tr></thead>
              <tbody>
                {res.filas.map((f, i) => (
                  <tr key={i} className={f.error ? 'fila-error' : ''}>
                    <td>{f.apellido}</td><td>{f.nombre}</td><td>{f.puesto}</td><td>{f.linea}</td><td>{f.division}</td>
                    <td>{f.error || (porClave[claveJugador(f)] ? 'actualiza' : 'nuevo')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="acciones">
        {res && validas.length > 0 && (
          <button className="btn" disabled={guardando} onClick={importar}>
            {guardando ? 'Importando…' : `Importar ${validas.length}`}
          </button>
        )}
        <button className="btn secundario" onClick={alTerminar}>Volver</button>
      </div>
    </section>
  )
}
