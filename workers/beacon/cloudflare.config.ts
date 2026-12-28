import * as entrypoint from './src/index.ts' with { type: 'cf-worker' };

/**
 * Production configuration for the first-party telemetry beacon Worker (`tothedata-beacon`).
 *
 * Uses a Zone Route trigger (`tothedata.org/_v/e*`) so it takes precedence on `/_v/e*`
 * while deliberately omitting `domains` (never colliding with `tothedata-web`'s Custom Domain
 * `tothedata.org`).
 */
const config = {
  ...(process.env.CLOUDFLARE_ACCOUNT_ID ? { accountId: process.env.CLOUDFLARE_ACCOUNT_ID } : {}),
  worker: {
    name: 'tothedata-beacon',
    compatibilityDate: '2026-12-27',
    entrypoint,
    triggers: [
      {
        type: 'fetch',
        pattern: 'tothedata.org/_v/e*',
        zone: 'tothedata.org',
      },
    ],
    env: {
      AE: {
        type: 'analytics-engine-dataset',
        name: 'tothedata_web_events',
      },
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
