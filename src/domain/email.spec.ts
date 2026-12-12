import { describe, expect, it } from 'vitest'
import { isEmail } from './email'

describe('isEmail', () => {
  it.each(['nombre@vantia.lab', 'a@b.c', 'a.b+c@dom.co.uk'])('accepts %s', (v) => {
    expect(isEmail(v)).toBe(true)
  })
  it.each(['', 'sin-arroba', '@dom.co', 'a@', 'a@dom', 'a@.co', 'a@dom.', 'a b@dom.co', 'a@@dom.co', 'a@b@dom.co'])('rejects %j', (v) => {
    expect(isEmail(v)).toBe(false)
  })
  it('stays fast on hostile input (no backtracking)', () => {
    const start = Date.now()
    isEmail('a@' + 'b'.repeat(200_000))
    isEmail('a'.repeat(200_000) + '@')
    expect(Date.now() - start).toBeLessThan(500)
  })
})
