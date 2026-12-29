// A local, tab-scoped pilot switcher. No cloud account or network requests.
export const sessionKey = 'jumpers.activePilot'
export const pilotKey = (id) => 'jumpers.profile.' + id
export function pilotSession() {
  try {
    const { id, proof } = JSON.parse(sessionStorage.getItem(sessionKey))
    const record = JSON.parse(localStorage.getItem(pilotKey(id)))
    if (record?.proof && record.proof === proof) return { id, name: record.name }
  } catch {}
  return null
}
export const active = pilotSession()
export function settingKey(key) {
  return active ? 'jumpers.player.' + active.id + '.' + key : 'jumpers.' + key
}
