import './loadEnv.ts'
import app from './app.ts'

const port = Number(process.env.PORT ?? 3001)
const mockMode = process.env.MOCK_EXTERNAL_APIS === 'true'

app.listen(port, () => {
  console.log(
    `Express API server listening on http://localhost:${port} (mockMode=${mockMode})`,
  )
})
