import { once } from 'node:events';

process.env.NODE_ENV ??= 'test';
process.env.PORT ??= '3000';
process.env.FRONTEND_ORIGIN ??= 'http://localhost:5173';

const { app } = await import('../src/app.js');

/**
 * @param {{
 *   method?: string,
 *   path: string,
 *   body?: unknown,
 *   formData?: FormData,
 * }} options
 * @returns {Promise<{ status: number, body: unknown }>}
 */
export const request = async ({ method = 'GET', path, body, formData }) => {
  const server = app.listen(0);
  await once(server, 'listening');

  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to bind ephemeral test server');
    }

    /** @type {Record<string, string>} */
    const headers = {};
    let payload;

    if (formData !== undefined) {
      payload = formData;
    } else if (body !== undefined) {
      payload = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = String(Buffer.byteLength(payload));
    }

    const response = await fetch(`http://127.0.0.1:${address.port}${path}`, {
      method,
      headers,
      body: payload,
    });

    const text = await response.text();
    const parsed = text.length > 0 ? JSON.parse(text) : null;

    return {
      status: response.status,
      body: parsed,
    };
  } finally {
    server.close();
    await once(server, 'close');
  }
};
