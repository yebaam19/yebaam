import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const roomCount = 12
const members = 8
const rounds = 16
const workerName = 'local-presence-test'
const roomClass = 'PresenceRoom'
const compatibilityDate = '2026-10-01' // Keep runs comparable across workerd upgrades.
const mf = new Miniflare(
  convertV4MiniflareOptions({
    host: '127.0.0.1',
    workers: [
      {
        name: workerName,
        modules: true,
        scriptPath: fileURLToPath(new URL('./room.mjs', import.meta.url)),
        compatibilityDate,
        durableObjects: { ROOMS: { className: roomClass, useSQLite: true } },
      },
    ],
  })
)

const clients = []
const errors = []
const roomName = (room) => 'room-' + room
const principal = (room, member) => 'p' + (room * members + member)

function nextEvent(target, type) {
  let timeout
  return new Promise((resolve, reject) => {
    const handler = (event) => {
      clearTimeout(timeout)
      resolve(event.detail)
    }
    timeout = setTimeout(() => {
      target.removeEventListener(type, handler)
      reject(new Error('Timeout waiting for ' + type))
    }, 5000)
    target.addEventListener(type, handler, { once: true })
  })
}

async function connect(stub, room, member) {
  const subject = principal(room, member)
  const response = await stub.fetch('http://localhost/', {
    headers: { Upgrade: 'websocket', 'X-Lab-Principal': subject },
  })
  assert.equal(response.status, 101)
  const socket = response.webSocket
  const events = new EventTarget()
  const client = { socket, events, subject, online: 0, received: 0 }
  socket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data)
    if (data.kind === 'presence') client.online = data.online
    if (data.kind === 'typing') {
      client.received++
      if (Math.floor(Number(data.subject.slice(1)) / members) !== room) errors.push('cross-room signal')
    }
    events.dispatchEvent(new CustomEvent(data.kind, { detail: data }))
  })
  socket.addEventListener('close', (event) => {
    events.dispatchEvent(new CustomEvent('closed', { detail: event.code }))
  })
  const ready = nextEvent(events, 'presence')
  socket.accept()
  await ready
  clients.push(client)
  return client
}

async function broadcast(group, senderIndex, active) {
  const sender = group[senderIndex]
  const listeners = group.filter((peer) => peer !== sender)
  const started = performance.now()
  const deliveries = listeners.map(async (recipient) => {
    const data = await nextEvent(recipient.events, 'typing')
    assert.deepEqual(data, { kind: 'typing', subject: sender.subject, active })
    return performance.now() - started
  })
  sender.socket.send(active ? 'typing:start' : 'typing:stop')
  return Promise.all(deliveries)
}

try {
  assert.equal((await mf.dispatchFetch('http://localhost/room')).status, 404)
  const namespace = await mf.getDurableObjectNamespace('ROOMS')
  const stubs = Array.from({ length: roomCount }, (_, i) => namespace.get(namespace.idFromName(roomName(i))))
  assert.equal((await stubs[0].fetch('http://localhost/', { headers: { Upgrade: 'websocket' } })).status, 403)
  const groups = await Promise.all(
    stubs.map(async (stub, room) => {
      const group = []
      for (let member = 0; member < members; member++) group.push(await connect(stub, room, member))
      return group
    })
  )
  const samples = []
  for (let round = 0; round < rounds; round++) {
    const deliveries = await Promise.all(groups.map((group) => broadcast(group, round % members, round < members)))
    samples.push(...deliveries.flat())
  }
  for (const client of clients) {
    assert.equal(client.online, members)
    assert.equal(client.received, rounds - rounds / members)
  }

  // Force eviction in workerd while all eight sessions of the first room are open.
  await mf.unsafeEvictDurableObject(workerName, roomClass, { name: roomName(0), webSockets: 'hibernate' })
  const group = groups[0]
  await broadcast(group, 0, true)
  const extraTab = await connect(stubs[0], 0, 0)
  assert.equal(extraTab.online, members)
  await broadcast(group, 0, true)
  // The next other-member event fences the same-sender frame on this socket.
  const otherTabSignal = nextEvent(extraTab.events, 'typing')
  await broadcast(group, 1, false)
  assert.equal((await otherTabSignal).subject, group[1].subject)
  assert.equal(extraTab.received, 1)
  const tabClosed = nextEvent(extraTab.events, 'closed')
  extraTab.socket.close(1000, 'Tab closed')
  await tabClosed

  const fewer = nextEvent(group[1].events, 'presence')
  group[0].socket.close(1000, 'Reconnect')
  assert.equal((await fewer).online, members - 1)
  const restored = nextEvent(group[1].events, 'presence')
  group[0] = await connect(stubs[0], 0, 0)
  assert.equal((await restored).online, members)
  await broadcast(group, 0, false)

  // No free-form content or client-supplied identity is relayed.
  const rejected = nextEvent(group[0].events, 'closed')
  group[0].socket.send('{"subject":"p1","kind":"message","text":"fixture"}')
  assert.equal(await rejected, 1008)
  // A second synchronized round acts as a delivery fence in every other room.
  await Promise.all(groups.slice(1).map((group) => broadcast(group, 0, false)))
  assert.deepEqual(errors, [])
  assert.equal(samples.length, roomCount * rounds * (members - 1))
  samples.sort((a, b) => a - b)
  const percentile = (p) => Number(samples[Math.ceil(samples.length * p) - 1].toFixed(3))
  console.log(
    JSON.stringify(
      {
        sampledAt: new Date().toISOString(),
        runtime: 'workerd via Miniflare, loopback',
        compatibilityDate,
        rooms: roomCount,
        concurrentSockets: roomCount * members,
        typingSignals: roomCount * rounds,
        expectedDeliveries: roomCount * rounds * (members - 1),
        receivedDeliveries: samples.length,
        p50Ms: percentile(0.5),
        p95Ms: percentile(0.95),
        p99Ms: percentile(0.99),
        crossRoomSignals: errors.length,
        hibernatedRoomRecovered: true,
        sameUserTwoTabsCountAsOne: true,
        memberReconnectRecovered: true,
        invalidFrameClosedWith: 1008,
        publicRouteStatus: 404,
      },
      null,
      2
    )
  )
} finally {
  for (const { socket } of clients) if (socket.readyState === 1) socket.close(1000, 'Test ended')
  await mf.dispose()
}
