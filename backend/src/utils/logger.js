// Event names are constants. Never serialize exception objects, request paths or bodies.
export function createLogger(output = console, env = process.env) {
  function log(level, event, meta = {}) {
    if (level === 'debug' && env.NODE_ENV === 'production') return;
    const { status, requestId, count, port, durationMs } = meta;
    const message = typeof event === 'string' && /^[a-zA-Z ]{1,80}$/.test(event) ? event : 'Application event';
    output[level](JSON.stringify({ time: new Date().toISOString(), level, message,
      status: Number.isInteger(status) ? status : undefined,
      requestId: /^[a-f0-9-]{36}$/i.test(requestId) ? requestId : undefined,
      durationMs: Number.isFinite(durationMs) ? durationMs : undefined,
      count: Number.isInteger(count) ? count : undefined,
      port: Number.isInteger(port) ? port : undefined }));
  }
  return {
    info: (event, meta) => log('info', event, meta),
    success: (event, meta) => log('info', event, meta),
    warn: (event, meta) => log('warn', event, meta),
    error: (event, meta) => log('error', event, meta),
    debug: (event, meta) => log('debug', event, meta)
  };
}

export const logger = createLogger();
