import { createHmac, randomUUID } from 'node:crypto'
import dns from 'node:dns'
import https from 'node:https'
import net from 'node:net'

// L'indirizzo lo sceglie l'utente: il server non deve poter raggiungere per
// conto suo reti interne o servizi del cloud.
const NOT_PUBLIC = new net.BlockList()
for (const [address, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) {
  NOT_PUBLIC.addSubnet(address, prefix)
}

export const isPublicIp = (address: string) =>
  net.isIPv4(address) && !NOT_PUBLIC.check(address)

/** Accetta solo indirizzi https con un nome di dominio e la porta standard. */
export function parseWebhookUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 500) return null
  try {
    const url = new URL(value.trim())
    const isDomain = url.hostname.includes('.') && !net.isIP(url.hostname) && !url.hostname.startsWith('[')
    return url.protocol === 'https:' && isDomain && !url.port && !url.username && !url.password
      ? url.href
      : null
  } catch {
    return null
  }
}

// Il controllo avviene sull'indirizzo usato davvero per connettersi: un dominio
// non può superarlo e poi puntare altrove.
const publicLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { family: 4, all: true }, (error, addresses) => {
    const allowed = error ? [] : addresses.filter((a) => isPublicIp(a.address))
    if (allowed.length === 0) {
      callback(error || new Error('Indirizzo del webhook non pubblico'), '')
    } else if (options.all) {
      callback(null, allowed)
    } else {
      callback(null, allowed[0].address, 4)
    }
  })
}

export function signWebhook(secret: string, timestamp: string, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`
}

/**
 * Invia un evento e dice se il destinatario ha risposto 2xx. Non segue i redirect.
 * shortcut: un solo tentativo, se serve la consegna garantita usare una coda
 */
export function sendWebhook(
  target: { url: string; secret: string },
  event: string,
  data: unknown
): Promise<boolean> {
  const body = JSON.stringify({ id: randomUUID(), event, createdAt: new Date().toISOString(), data })
  const timestamp = String(Math.floor(Date.now() / 1000))
  return new Promise((resolve) => {
    const request = https.request(
      target.url,
      {
        method: 'POST',
        lookup: publicLookup,
        signal: AbortSignal.timeout(10_000),
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          'User-Agent': 'CaptionBoost-Webhook',
          'X-CaptionBoost-Timestamp': timestamp,
          'X-CaptionBoost-Signature': signWebhook(target.secret, timestamp, body),
        },
      },
      (response) => {
        const status = response.statusCode || 0
        response.destroy()
        resolve(status >= 200 && status < 300)
      }
    )
    request.on('error', (error) => {
      console.error('Webhook error:', error.message)
      resolve(false)
    })
    request.end(body)
  })
}
