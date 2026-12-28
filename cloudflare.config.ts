/**
 * Assets-only Cloudflare Workers Static Assets configuration for tothedata.org.
 * Deployed manually after `npm run build` via `cf deploy ./dist`.
 * Plain default export avoids adding `cf`/`workerd` to root package.json.
 */
const config = {
  ...(process.env.CLOUDFLARE_ACCOUNT_ID ? { accountId: process.env.CLOUDFLARE_ACCOUNT_ID } : {}),
  worker: {
    name: 'tothedata-web',
    compatibilityDate: '2026-12-27',
    domains: ['tothedata.org'],
    assets: {
      htmlHandling: 'auto-trailing-slash',
      notFoundHandling: '404-page',
    },
    observability: {
      enabled: true,
      redactQueryString: true,
      logs: {
        enabled: true,
        invocationLogs: false,
        headSamplingRate: 0.1,
      },
      traces: {
        enabled: false,
      },
      issues: {
        enabled: true,
      },
    },
  },
} as const;

export default config;
