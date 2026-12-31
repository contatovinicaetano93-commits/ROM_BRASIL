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

  it('rejeita endpoint http, host arbitrário e payload incompleto', () => {
    expect(parsePushSubscription({ endpoint: 'http://example.com', keys: { p256dh: 'a', auth: 'b' } })).toBeNull()
    expect(parsePushSubscription({ endpoint: 'https://example.com', keys: { p256dh: 'a', auth: 'b' } })).toBeNull()
    expect(
      parsePushSubscription({
        endpoint: 'https://evil.example/steal',
        keys: { p256dh: 'a', auth: 'b' },
      }),
    ).toBeNull()
    expect(parsePushSubscription({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc' })).toBeNull()
    expect(parsePushSubscription(null)).toBeNull()
  })

  it('aceita hosts dos serviços de push', () => {
    expect(
      parsePushSubscription({
        endpoint: 'https://web.push.apple.com/Qabc',
        keys: { p256dh: 'a', auth: 'b' },
      }),
    ).not.toBeNull()
    expect(
      parsePushSubscription({
        endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/abc',
        keys: { p256dh: 'a', auth: 'b' },
      }),
    ).not.toBeNull()
  })
})

describe('pushUserKey', () => {
  it('prefere employeeId e normaliza login', () => {
    expect(pushUserKey({ user: 'Admin', employeeId: 'emp-1' })).toBe('employee:emp-1')
    expect(pushUserKey({ user: 'Admin', employeeId: null })).toBe('user:admin')
  })
})
