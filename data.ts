import { formatNigeriaDayMonth } from './utils'

export type Visit = {
  id: string
  code: string
  name: string
  company: string
  enteredAt: string
  exitedAt?: string
}

function generateCode(enteredAt: string) {
  const random4 = String(Math.floor(1000 + Math.random() * 9000))
  return `NAHCO-${formatNigeriaDayMonth(enteredAt)}-${random4}`
}

const STORAGE_KEY = 'nahco-visits'
const seedTimes = [Date.now() - 48 * 60 * 1000, Date.now() - 23 * 60 * 1000, Date.now() - 8 * 60 * 1000].map((t) => new Date(t).toISOString())
const seed: Visit[] = [
  { id: '1', code: generateCode(seedTimes[0]), name: 'Amina Mohammed', company: 'SkyLink Aviation', enteredAt: seedTimes[0] },
  { id: '2', code: generateCode(seedTimes[1]), name: 'David Okoro', company: 'AeroServe Ltd.', enteredAt: seedTimes[1] },
  { id: '3', code: generateCode(seedTimes[2]), name: 'Fatima Kalu', company: 'NAHCO Aviation', enteredAt: seedTimes[2] },
]

function read(): Visit[] {
  if (typeof window === 'undefined') return seed
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (!stored) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed))
    return seed
  }
  try { return JSON.parse(stored) as Visit[] } catch { return seed }
}

function write(visits: Visit[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(visits))
  window.dispatchEvent(new Event('nahco-visits-updated'))
}

export function getVisits() { return read().sort((a, b) => +new Date(b.enteredAt) - +new Date(a.enteredAt)) }
export function getActiveVisits() { return getVisits().filter((visit) => !visit.exitedAt) }
export function createVisit(input: Omit<Visit, 'id' | 'code' | 'enteredAt' | 'exitedAt'>) {
  const enteredAt = new Date().toISOString()
  const visit: Visit = { ...input, id: crypto.randomUUID(), code: generateCode(enteredAt), enteredAt }
  write([visit, ...read()])
  return visit
}
export function signOutVisit(id: string) {
  const updated = read().map((visit) => visit.id === id ? { ...visit, exitedAt: new Date().toISOString() } : visit)
  write(updated)
  return updated.find((visit) => visit.id === id)
}
export function subscribeVisits(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener('nahco-visits-updated', callback)
  return () => { window.removeEventListener('storage', callback); window.removeEventListener('nahco-visits-updated', callback) }
}
