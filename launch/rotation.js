// Only count visible, hands-off time. A long background pause should never
// skip through the roster when the user returns.
export function rotation(count, paused = false) {
  let index = 0, elapsed = 0, previous = null
  function select(i) {
    index = ((i % count) + count) % count
    elapsed = 0
    previous = null
    return index
  }
  return {
    get index() { return index },
    get paused() { return paused },
    select,
    pause(value) {
      paused = value
      previous = null
    },
    tick(now, blocked) {
      if (paused || blocked) {
        previous = null
        return false
      }
      if (previous !== null) elapsed += now - previous
      previous = now
      if (elapsed < 6000) return false
      index = (index + 1) % count
      elapsed = 0
      return true
    },
  }
}
