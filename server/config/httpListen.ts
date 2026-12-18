const DEFAULT_PORT = 3001
const DEFAULT_HOST = '127.0.0.1'

export interface HttpListenAddress {
  readonly port: number
  readonly host: string
}

/**
 * The API stays on loopback unless HOST is set. Nginx on the VM is the
 * public listener, so Express is not reachable from other machines by default.
 */
export function resolveHttpListen(env: NodeJS.ProcessEnv = process.env): HttpListenAddress {
  const rawPort = env.PORT?.trim() || String(DEFAULT_PORT)
  if (!/^\d+$/.test(rawPort)) {
    throw new Error(`PORT must be an integer from 1 to 65535, received "${rawPort}"`)
  }

  const port = Number(rawPort)
  if (port < 1 || port > 65535) {
    throw new Error(`PORT must be an integer from 1 to 65535, received "${rawPort}"`)
  }

  const host = env.HOST?.trim() || DEFAULT_HOST
  return { port, host }
}
