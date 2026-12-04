export function validCompoffDuration(hours: string, minutes: string) {
  const h = Number(hours || 0)
  const m = Number(minutes || 0)
  return Number.isInteger(h) && h >= 0 && h <= 9999 && Number.isInteger(m) && m >= 0 && m < 60 && h * 60 + m > 0
}

export function formatCompoffDuration(decimalHours: number) {
  const totalSeconds = Math.round(decimalHours * 3600)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return `${hours}h ${minutes}m${seconds ? ` ${seconds}s` : ''}`
}
