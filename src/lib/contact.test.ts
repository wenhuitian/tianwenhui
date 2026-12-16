import { describe, expect, it } from 'vitest'
import { isSafeContactValue, parseContact } from './contact'

describe('reading contact entries', () => {
  it.each([
    [
      '邮箱',
      'erdunwork@gmail.com',
      { kind: 'email', href: 'mailto:erdunwork@gmail.com', display: 'erdunwork@gmail.com' }
    ],
    ['Email', 'mailto:me@example.com', { kind: 'email', href: 'mailto:me@example.com', display: 'me@example.com' }],
    ['GitHub', 'https://github.com/ErdunE', { kind: 'github', href: 'https://github.com/ErdunE', display: '@ErdunE' }],
    ['GitHub', 'github.com/ErdunE', { kind: 'github', href: 'https://github.com/ErdunE', display: '@ErdunE' }],
    [
      '领英',
      'https://www.linkedin.com/in/erdune/',
      { kind: 'linkedin', href: 'https://www.linkedin.com/in/erdune/', display: '/in/erdune' }
    ],
    ['微信', 'wxid_erdun', { kind: 'wechat', href: null, display: 'wxid_erdun' }],
    ['微信', '13800138000', { kind: 'wechat', href: null, display: '13800138000' }],
    ['电话', '+86 138 0013 8000', { kind: 'phone', href: 'tel:+8613800138000', display: '+86 138 0013 8000' }],
    [
      'WhatsApp',
      'https://wa.me/19789544270',
      { kind: 'whatsapp', href: 'https://wa.me/19789544270', display: 'wa.me/19789544270' }
    ],
    [
      '小红书',
      'https://xhslink.com/m/4lKgPEuKzoA',
      { kind: 'xiaohongshu', href: 'https://xhslink.com/m/4lKgPEuKzoA', display: 'xhslink.com/m/4lKgPEuKzoA' }
    ],
    [
      '博客',
      'www.example.com/blog',
      { kind: 'web', href: 'https://www.example.com/blog', display: 'example.com/blog' }
    ],
    ['QQ', '123456789', { kind: 'text', href: null, display: '123456789' }],
    [
      'WhatsApp',
      '+1 978 954 4270',
      { kind: 'whatsapp', href: 'https://wa.me/19789544270', display: '+1 978 954 4270' }
    ],
    ['Telegram', '@erdun', { kind: 'text', href: null, display: '@erdun' }]
  ])('%s: %s', (label, value, expected) => {
    expect(parseContact(label, value)).toEqual(expected)
  })

  it('never turns an unsafe scheme into a link', () => {
    expect(parseContact('x', 'javascript:alert(1)').href).toBeNull()
    expect(parseContact('x', 'data:text/html,hi').href).toBeNull()
  })

  it('accepts text, emails and web links, and rejects other schemes', () => {
    expect(isSafeContactValue('me@example.com')).toBe(true)
    expect(isSafeContactValue('wxid_erdun')).toBe(true)
    expect(isSafeContactValue('https://github.com/x')).toBe(true)
    expect(isSafeContactValue('tel:+861380000')).toBe(true)
    expect(isSafeContactValue('javascript:alert(1)')).toBe(false)
    expect(isSafeContactValue(' JavaScript:alert(1)')).toBe(false)
    expect(isSafeContactValue('data:text/html,hi')).toBe(false)
  })
})
