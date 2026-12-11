import { config } from 'dotenv'

// A parent shell can keep MOCK_EXTERNAL_APIS=true from an earlier mock session.
// The default dotenv loader leaves existing variables untouched, so editing
// `.env` to false would not switch the parser off the mock path.
config({ override: true })
