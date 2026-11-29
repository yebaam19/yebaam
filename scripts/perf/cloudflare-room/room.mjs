import { DurableObject } from 'cloudflare:workers'

// The runner is the only holder of the namespace. No public upgrade route.
const privateWorker = { fetch: () => new Response(null, { status: 404 }) }
export default privateWorker

export class PresenceRoom extends DurableObject {
  fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response(null, { status: 426 })
    }
    // Synthetic principal injected by the test's private binding.
    const subject = request.headers.get('X-Lab-Principal')
    if (!subject || !/^p[0-9]+$/.test(subject)) return new Response(null, { status: 403 })
    const [client, server] = Object.values(new WebSocketPair())
    const alreadyOnline = this.ctx.getWebSockets(subject).some((ws) => ws.readyState === 1)
    this.ctx.acceptWebSocket(server, [subject])
    server.serializeAttachment({ subject })
    const peers = this.#openPeers()
    const online = new Set(peers.map((peer) => peer.deserializeAttachment().subject)).size
    const presence = JSON.stringify({ kind: 'presence', online })
    this.#deliver(alreadyOnline ? [server] : peers, presence)
    return new Response(null, { status: 101, webSocket: client })
  }

  webSocketMessage(sender, frame) {
    if (frame !== 'typing:start' && frame !== 'typing:stop') {
      sender.close(1008, 'Unknown signal')
      return
    }
    const { subject } = sender.deserializeAttachment()
    const recipients = this.#openPeers(sender).filter((peer) => peer.deserializeAttachment().subject !== subject)
    this.#deliver(
      recipients,
      JSON.stringify({
        kind: 'typing',
        subject,
        active: frame === 'typing:start',
      })
    )
  }

  webSocketClose(socket, code) {
    if (code !== 1006) socket.close()
    const peers = this.#openPeers(socket)
    const subjects = new Set(peers.map((peer) => peer.deserializeAttachment().subject))
    if (!subjects.has(socket.deserializeAttachment().subject)) {
      this.#deliver(peers, JSON.stringify({ kind: 'presence', online: subjects.size }))
    }
  }

  #openPeers(except) {
    return this.ctx.getWebSockets().filter((peer) => peer.readyState === 1 && peer !== except)
  }

  #deliver(peers, value) {
    for (const peer of peers) {
      try {
        peer.send(value)
      } catch {
        peer.close(1011, 'Unavailable')
      }
    }
  }
}
