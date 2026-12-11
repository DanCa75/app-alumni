// Guarda en el celular (IndexedDB) el plantel, la asistencia y las marcas
// hechas sin señal. Cuando vuelve la conexión, sube lo pendiente.
import { get, set, update } from 'idb-keyval'
import { supabase } from './supabase'

const K_JUGADORES = 'jugadores'
const K_COLA = 'cola-asistencia'
const kAsis = (fecha) => `asistencia:${fecha}`

const oyentes = new Set()
export function alCambiarPendientes(fn) {
  oyentes.add(fn)
  pendientes().then(fn)
  return () => oyentes.delete(fn)
}
async function avisar() {
  const n = await pendientes()
  oyentes.forEach((fn) => fn(n))
}

export async function pendientes() {
  return Object.keys((await get(K_COLA)) || {}).length
}

// ---------- Plantel ----------
export async function cargarJugadores() {
  try {
    if (!navigator.onLine) throw new Error('sin señal')
    const { data, error } = await supabase
      .from('jugadores')
      .select('id,nombre,apellido,puesto,linea,division,email,activo')
      .order('apellido').order('nombre')
    if (error) throw error
    await set(K_JUGADORES, data)
    return { data, offline: false }
  } catch (e) {
    const data = await get(K_JUGADORES)
    if (data) return { data, offline: true }
    throw e
  }
}

// ---------- Asistencia de una fecha: { jugador_id: true|false } ----------
export async function cargarAsistencia(fecha) {
  let marcas
  let offline = false
  try {
    if (!navigator.onLine) throw new Error('sin señal')
    const { data, error } = await supabase
      .from('asistencia').select('jugador_id,presente').eq('fecha', fecha)
    if (error) throw error
    marcas = Object.fromEntries(data.map((r) => [r.jugador_id, r.presente]))
    await set(kAsis(fecha), marcas)
  } catch {
    marcas = (await get(kAsis(fecha))) || {}
    offline = true
  }
  // Lo que todavía no se subió tiene prioridad sobre lo del servidor.
  const cola = (await get(K_COLA)) || {}
  for (const m of Object.values(cola)) if (m.fecha === fecha) marcas[m.jugador_id] = m.presente
  return { marcas, offline }
}

// presente: true | false | null (null = borrar la marca)
export async function marcar(fecha, jugador_id, presente) {
  await update(kAsis(fecha), (m = {}) => {
    const c = { ...m }
    if (presente === null) delete c[jugador_id]
    else c[jugador_id] = presente
    return c
  })
  await update(K_COLA, (c = {}) => ({
    ...c, [`${jugador_id}|${fecha}`]: { jugador_id, fecha, presente, ts: Date.now() },
  }))
  await avisar()
  sincronizar()
}

let sincronizando = null
export function sincronizar() {
  if (!sincronizando) sincronizando = subir().finally(() => { sincronizando = null })
  return sincronizando
}

async function subir() {
  if (!navigator.onLine) return
  const cola = (await get(K_COLA)) || {}
  const items = Object.entries(cola)
  if (!items.length) return

  const aGuardar = items.filter(([, m]) => m.presente !== null)
  const aBorrar = items.filter(([, m]) => m.presente === null)
  const subidos = []

  if (aGuardar.length) {
    const { error } = await supabase.from('asistencia').upsert(
      aGuardar.map(([, m]) => ({ jugador_id: m.jugador_id, fecha: m.fecha, presente: m.presente })),
      { onConflict: 'jugador_id,fecha' },
    )
    if (!error) subidos.push(...aGuardar)
    else console.warn('No se pudo subir la asistencia', error)
  }
  for (const it of aBorrar) {
    const { error } = await supabase.from('asistencia').delete()
      .eq('jugador_id', it[1].jugador_id).eq('fecha', it[1].fecha)
    if (!error) subidos.push(it)
  }

  // Sacar de la cola solo lo que no se volvió a tocar mientras subía.
  await update(K_COLA, (c = {}) => {
    const r = { ...c }
    for (const [k, m] of subidos) if (r[k]?.ts === m.ts) delete r[k]
    return r
  })
  await avisar()
}

// Reintentos automáticos
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => sincronizar())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sincronizar()
  })
  setInterval(() => sincronizar(), 30000)
}
