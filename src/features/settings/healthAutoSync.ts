const interval = 15 * 60_000

export function autoKey(userId: string) {
  return 'momentum:health:auto:' + userId
}

export function autoDue(userId: string, now = Date.now()) {
  const key = autoKey(userId)
  if (localStorage.getItem(key) !== 'on') return false
  const last = Number(localStorage.getItem(key + ':last'))
  return !last || last > now || now - last >= interval
}
