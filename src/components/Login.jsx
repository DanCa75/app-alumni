import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { CLUB } from '../club.config'

// Login con código de 6 dígitos por email (funciona bien dentro de la app instalada,
// a diferencia del "link mágico", que en iPhone abre Safari en vez de la app).
export default function Login() {
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [paso, setPaso] = useState('email')
  const [msg, setMsg] = useState('')
  const [cargando, setCargando] = useState(false)

  const pedirCodigo = async (e) => {
    e.preventDefault(); setCargando(true); setMsg('')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.origin },  // si el email trae link en vez de código, también sirve
    })
    setCargando(false)
    if (error) return setMsg(error.message.includes('rate') ? 'Demasiados intentos. Esperá unos minutos.' : error.message)
    setPaso('codigo')
  }

  const verificar = async (e) => {
    e.preventDefault(); setCargando(true); setMsg('')
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: codigo.trim(), type: 'email' })
    setCargando(false)
    if (error) setMsg('Código incorrecto o vencido.')
  }

  return (
    <div className="login">
      <img src="/escudo.png" alt="" className="escudo-grande" />
      <h1>{CLUB.nombre}</h1>
      {paso === 'email' ? (
        <form onSubmit={pedirCodigo}>
          <label>Tu email
            <input type="email" required autoComplete="email" inputMode="email"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="btn" disabled={cargando}>{cargando ? 'Enviando…' : 'Recibir código'}</button>
        </form>
      ) : (
        <form onSubmit={verificar}>
          <p>Te mandamos un email a <b>{email}</b>. Escribí el código que trae, o tocá el link del email.</p>
          <label>Código
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={10} required autoFocus
              value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} />
          </label>
          <button className="btn" disabled={cargando}>{cargando ? 'Verificando…' : 'Entrar'}</button>
          <button type="button" className="link" onClick={() => { setPaso('email'); setCodigo('') }}>Cambiar email</button>
        </form>
      )}
      {msg && <p className="error">{msg}</p>}
    </div>
  )
}
