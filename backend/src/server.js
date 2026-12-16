import { app } from './app.js';
import { env } from './config/env.js';

const HOST = '0.0.0.0';

app.listen(env.PORT, HOST, () => {
  console.log(
    `Backend listening on http://${HOST}:${env.PORT} (${env.NODE_ENV})`,
  );
});
