import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fechaLarga } from '../lib/fechas'

// Vista del jugador: su ficha y sus asistencias.
export default function MiAsistencia({ perfil }) {
  const [jugador, setJugador] = useState(undefined)
  const [registros, setRegistros] = useState([])

  useEffect(() => {
    supabase.from('jugadores').select('id,nombre,apellido,puesto,linea,division')
      .eq('perfil_id', perfil.id).maybeSingle()
      .then(({ data }) => {
        setJugador(data)
        if (data) supabase.from('asistencia').select('fecha,presente').eq('jugador_id', data.id)
          .order('fecha', { ascending: false }).limit(60).then(({ data }) => setRegistros(data || []))
      })
  }, [perfil.id])

  if (jugador === undefined) return <p className="centro">Cargando…</p>
  if (!jugador) return (
    <div className="centro">
      <p>Tu email (<b>{perfil.email}</b>) todavía no está asociado a ningún jugador del plantel.</p>
      <p>Pedile al manager que lo cargue en tu ficha.</p>
    </div>
  )

  const pres = registros.filter((r) => r.presente).length
  return (
    <section>
      <h2>{jugador.nombre} {jugador.apellido}</h2>
      <p className="sub">{jugador.puesto} · {jugador.linea} · {jugador.division}</p>
      <div className="resumen">
        <div className="resumen-principal">
          <span className="grande">{pres}</span><span>/ {registros.length}</span><small>entrenamientos</small>
        </div>
      </div>
      <ul className="lista">
        {registros.map((r) => (
          <li key={r.fecha} className={r.presente ? 'presente' : 'ausente'}>
            <div className="jugador"><strong>{fechaLarga(r.fecha)}</strong></div>
            <span>{r.presente ? 'Presente' : 'Ausente'}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
