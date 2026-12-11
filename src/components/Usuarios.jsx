import { useEffect, useState } from 'react'
import { supabase, ROLES } from '../lib/supabase'

// Solo el manager: ve quién entró a la app y le asigna el rol.
export default function Usuarios({ yo }) {
  const [perfiles, setPerfiles] = useState(null)
  const [msg, setMsg] = useState('')

  const cargar = () => supabase.from('perfiles').select('id,email,nombre,rol').order('rol').order('email')
    .then(({ data }) => setPerfiles(data || []))
  useEffect(() => { cargar() }, [])

  const cambiar = async (p, rol) => {
    setMsg('')
    const { error } = await supabase.from('perfiles').update({ rol }).eq('id', p.id)
    if (error) setMsg(error.message)
    cargar()
  }

  if (!perfiles) return <p className="centro">Cargando…</p>
  return (
    <section>
      <p className="sub">Cualquiera que entra con su email queda como <b>Jugador</b>. Acá le das rol de staff.
        Para que un jugador vea su asistencia, cargá su email en su ficha del plantel.</p>
      {msg && <p className="error">{msg}</p>}
      <ul className="lista">
        {perfiles.map((p) => (
          <li key={p.id}>
            <div className="jugador"><strong>{p.email}</strong>{p.nombre && <small>{p.nombre}</small>}</div>
            <select value={p.rol} disabled={p.id === yo.id} onChange={(e) => cambiar(p, e.target.value)}>
              {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </section>
  )
}
