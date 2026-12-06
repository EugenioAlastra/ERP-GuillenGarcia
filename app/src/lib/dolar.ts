import type { UsdRate } from './types'

// API pública y gratuita de cotizaciones del dólar en Argentina
const API = 'https://dolarapi.com/v1/dolares'

export const RATE_LABEL: Record<string, string> = {
  oficial: 'Oficial',
  blue: 'Blue',
  bolsa: 'MEP (Bolsa)',
  contadoconliqui: 'Contado con liqui',
  mayorista: 'Mayorista',
  tarjeta: 'Tarjeta',
  cripto: 'Cripto',
  manual: 'Manual (la cargo yo)',
}

export const fetchUsdRates = async (): Promise<UsdRate[]> => {
  const res = await fetch(API)
  if (!res.ok) throw new Error('No se pudo obtener la cotización')
  const json = (await res.json()) as UsdRate[]
  return json.filter((r) => r.venta)
}
