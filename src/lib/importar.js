// Lee un Excel (.xlsx) o CSV y lo convierte en jugadores.
import Papa from 'papaparse'
import { readSheet } from 'read-excel-file/browser'

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().trim().replace(/\s+/g, ' ')

const COLUMNAS = {
  nombre: ['nombre', 'nombres', 'first name'],
  apellido: ['apellido', 'apellidos', 'last name'],
  puesto: ['puesto', 'posicion', 'position', 'pos'],
  linea: ['linea', 'fw/bk', 'fw-bk', 'line'],
  division: ['division', 'categoria', 'plantel'],
  email: ['email', 'mail', 'correo', 'e-mail'],
}

const FW_PUESTOS = ['pilar', 'hooker', 'talonador', 'segunda', 'segunda linea', 'ala', 'tercera',
  'tercera linea', 'octavo', 'prop', 'lock', 'flanker', 'number 8', 'forward']
const BK_PUESTOS = ['medio scrum', 'medioscrum', 'scrum half', 'apertura', 'fly half', 'centro',
  'wing', 'ala tres cuartos', 'fullback', 'full back', 'zaguero', 'back', 'tres cuartos', 'medio apertura']

export function deducirLinea(linea, puesto) {
  const l = norm(linea)
  if (['fw', 'f', 'forward', 'forwards', 'delantero', 'delanteros', 'pack'].includes(l)) return 'FW'
  if (['bk', 'b', 'back', 'backs', 'tres cuartos', 'tres cuartos'].includes(l)) return 'BK'
  const p = norm(puesto)
  const num = parseInt(p, 10)
  if (num >= 1 && num <= 8) return 'FW'
  if (num >= 9 && num <= 23) return num <= 15 ? 'BK' : null
  if (BK_PUESTOS.some((x) => p.includes(x))) return 'BK'   // primero BK: "ala tres cuartos"
  if (FW_PUESTOS.some((x) => p.includes(x))) return 'FW'
  return null
}

async function leerFilas(archivo) {
  const nombre = archivo.name.toLowerCase()
  if (nombre.endsWith('.csv') || nombre.endsWith('.txt')) {
    const texto = await archivo.text()
    const { data } = Papa.parse(texto, { skipEmptyLines: 'greedy' }) // detecta , o ;
    return data
  }
  if (nombre.endsWith('.xlsx')) return readSheet(archivo)
  throw new Error('Formato no soportado. Usá .xlsx o .csv (si tenés .xls, guardalo como .xlsx).')
}

// Devuelve { filas: [{nombre, apellido, puesto, linea, division, email, error}], columnasFaltantes }
export async function leerPlantel(archivo, divisionPorDefecto) {
  const filas = (await leerFilas(archivo)).filter((f) => f.some((c) => String(c ?? '').trim()))
  if (!filas.length) throw new Error('El archivo está vacío.')

  // Busca la fila de encabezados en las primeras 5
  let iEnc = filas.slice(0, 5).findIndex((f) =>
    f.some((c) => COLUMNAS.nombre.includes(norm(c))) && f.some((c) => COLUMNAS.apellido.includes(norm(c))))
  if (iEnc < 0) throw new Error('No encontré las columnas "Nombre" y "Apellido" en el encabezado.')

  const enc = filas[iEnc].map(norm)
  const idx = Object.fromEntries(Object.entries(COLUMNAS).map(([k, al]) => [k, enc.findIndex((c) => al.includes(c))]))
  const columnasFaltantes = Object.keys(idx).filter((k) => idx[k] < 0 && k !== 'email')

  const val = (f, k) => (idx[k] >= 0 ? String(f[idx[k]] ?? '').trim() : '')
  return {
    columnasFaltantes,
    filas: filas.slice(iEnc + 1).map((f) => {
      const j = {
        nombre: val(f, 'nombre'),
        apellido: val(f, 'apellido'),
        puesto: val(f, 'puesto') || null,
        division: val(f, 'division') || divisionPorDefecto || '',
        email: val(f, 'email').toLowerCase() || null,
      }
      j.linea = deducirLinea(val(f, 'linea'), j.puesto)
      j.error = !j.nombre || !j.apellido ? 'Falta nombre o apellido'
        : !j.linea ? 'No sé si es FW o BK'
        : !j.division ? 'Falta división' : null
      return j
    }),
  }
}

export const claveJugador = (j) => `${norm(j.nombre)}|${norm(j.apellido)}`

export function descargarPlantilla() {
  const csv = 'Nombre;Apellido;Puesto;Linea;Division;Email\n' +
    'Juan;Pérez;Pilar;FW;Primera;juan@ejemplo.com\n' +
    'Tomás;Gómez;Apertura;BK;Intermedia;\n'
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'plantilla-plantel.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}
