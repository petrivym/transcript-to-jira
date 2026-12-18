import { describe, expect, it } from 'vitest'
import { resolveHttpListen } from '../httpListen.ts'

describe('resolveHttpListen', () => {
  it('binds loopback and port 3001 when HOST and PORT are unset', () => {
    expect(resolveHttpListen({})).toEqual({ host: '127.0.0.1', port: 3001 })
  })

  it('uses a private VM port and keeps the API on loopback', () => {
    expect(resolveHttpListen({ PORT: '3102', HOST: '127.0.0.1' })).toEqual({
      host: '127.0.0.1',
      port: 3102,
    })
  })

  it('rejects a port that is not an integer in range', () => {
    expect(() => resolveHttpListen({ PORT: '0' })).toThrow(/PORT must be an integer/)
    expect(() => resolveHttpListen({ PORT: '65536' })).toThrow(/PORT must be an integer/)
    expect(() => resolveHttpListen({ PORT: 'abc' })).toThrow(/PORT must be an integer/)
  })
})
