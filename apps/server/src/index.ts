const PORT = Number(Bun.env.PORT || 3000)

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

function withCors(response: Response): Response {
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    response.headers.set(key, value)
  }
  return response
}

function apiWrapper(handler: () => Response | Promise<Response>): () => Promise<Response> {
  return async () => {
    try {
      const response = await handler()
      return withCors(response)
    }
    catch (err: any) {
      console.error('[API Error]', err)
      return withCors(new Response(
        JSON.stringify({ error: err.message || 'Internal Server Error' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      ))
    }
  }
}

const apiRoutes = {
  '/health': {
    GET: apiWrapper(
      () => new Response(
        JSON.stringify({ status: 'ok' }),
        {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        },
      ),
    ),
  },
}

Bun.serve({
  port: PORT,
  idleTimeout: 255,
  routes: apiRoutes,
  maxRequestBodySize: 5000 * 1024 * 1024,
  fetch() {
    return withCors(new Response('Not Found', { status: 404 }))
  },
  error(err: any) {
    console.error('[Server Error]', err)
    return withCors(new Response('Internal Server Error', { status: 500 }))
  },
})

console.warn(`✅ Server running on port ${PORT}`)
