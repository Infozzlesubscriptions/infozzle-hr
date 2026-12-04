import { formatCompoffDuration, validCompoffDuration } from '../lib/compoff-duration'

describe('comp-off hours and minutes', () => {
  it('accepts minute-only and combined durations', () => {
    expect(validCompoffDuration('', '1')).toBe(true)
    expect(validCompoffDuration('1', '20')).toBe(true)
    expect(validCompoffDuration('8', '')).toBe(true)
  })

  it('rejects empty/zero duration, decimal hours, and invalid minutes', () => {
    for (const [hours, minutes] of [['', ''], ['0', '0'], ['1.5', '20'], ['1', '60'], ['1', '-1'], ['1', '1.5']]) {
      expect(validCompoffDuration(hours, minutes)).toBe(false)
    }
  })

  it('formats minute precision without rounding decimal hours to hundredths', () => {
    expect(formatCompoffDuration(1 / 60)).toBe('0h 1m')
    expect(formatCompoffDuration(80 / 60)).toBe('1h 20m')
    expect(formatCompoffDuration(2.5)).toBe('2h 30m')
    expect(formatCompoffDuration(0.01)).toBe('0h 0m 36s')
  })
})
