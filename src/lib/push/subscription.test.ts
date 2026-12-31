import { describe, expect, it } from 'vitest'
import { parsePushSubscription, pushUserKey } from './subscription'

describe('parsePushSubscription', () => {
  it('aceita subscription HTTPS com chaves', () => {
    expect(
      parsePushSubscription({
        endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
        keys: { p256dh: 'abc', auth: 'def' },
      }),
    ).toEqual({
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
      keys: { p256dh: 'abc', auth: 'def' },
    })
  })

  it('rejeita endpoint http e payload incompleto', () => {
    expect(parsePushSubscription({ endpoint: 'http://example.com', keys: { p256dh: 'a', auth: 'b' } })).toBeNull()
    expect(parsePushSubscription({ endpoint: 'https://example.com' })).toBeNull()
    expect(parsePushSubscription(null)).toBeNull()
  })
})

describe('pushUserKey', () => {
  it('prefere employeeId e normaliza login', () => {
    expect(pushUserKey({ user: 'Admin', employeeId: 'emp-1' })).toBe('employee:emp-1')
    expect(pushUserKey({ user: 'Admin', employeeId: null })).toBe('user:admin')
  })
})
