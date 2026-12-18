import './loadEnv.ts'
import app from './app.ts'
import { resolveHttpListen } from './config/httpListen.ts'
import { isPricingEnabled } from './config/pricing.ts'

const { port, host } = resolveHttpListen()
const mockMode = process.env.MOCK_EXTERNAL_APIS === 'true'
const SHUTDOWN_TIMEOUT_MS = 10_000

const server = app.listen(port, host, () => {
  console.log(
    `Express API server listening on http://${host}:${port} (mockMode=${mockMode}, pricingEnabled=${isPricingEnabled()})`,
  )
})

function shutdown(signal: NodeJS.Signals): void {
  console.log(`Received ${signal}, closing the API server`)
  const timer = setTimeout(() => {
    console.error('Forced exit after shutdown timeout')
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS)
  timer.unref()

  server.close((error) => {
    clearTimeout(timer)
    if (error) {
      console.error(error)
      process.exit(1)
    }
    process.exit(0)
  })
}

process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
