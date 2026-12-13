import test from 'node:test'
import assert from 'node:assert/strict'
import { roomURL, socketURL } from '../src/client.js'
import { allowedOrigin } from '../worker/origin.js'

const frontend = 'https://apartment.example.vercel.app'
const worker = 'https://rooms.example.workers.dev'

test('a separately hosted frontend shares the same room without changing its invite link', () => {
  const page = new URL(frontend + '/?room=Friday-2&unrelated=1#anchor')
  assert.equal(roomURL(page).href, frontend + '/?room=Friday-2')
  assert.equal(
    socketURL(worker + '/', page).href,
    'wss://rooms.example.workers.dev/socket?room=Friday-2',
  )
  assert.equal(socketURL(worker, new URL(frontend + '/?room=bad%20room')).search, '')
})

test('no Vercel setting is needed for a Cloudflare or local deployment', () => {
  assert.equal(socketURL(undefined, new URL(worker)).href, 'wss://rooms.example.workers.dev/socket')
  assert.equal(socketURL('', new URL('http://localhost:5173')).href, 'ws://localhost:5173/socket')
})

test('only the configured HTTPS frontend can join from a different browser origin', () => {
  assert.ok(allowedOrigin(worker, worker))
  assert.ok(allowedOrigin(null, worker))
  assert.ok(allowedOrigin(frontend, worker, frontend + '/'))
  assert.ok(!allowedOrigin(frontend, worker))
  for (const origin of [
    'null',
    'https://other.vercel.app',
    frontend + '.example.org',
    'http://apartment.example.vercel.app',
  ]) {
    assert.ok(!allowedOrigin(origin, worker, frontend))
  }
})
