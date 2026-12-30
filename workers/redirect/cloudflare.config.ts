import * as entrypoint from './src/index.ts' with { type: 'cf-worker' };

const config = {
  ...(process.env.CLOUDFLARE_ACCOUNT_ID ? { accountId: process.env.CLOUDFLARE_ACCOUNT_ID } : {}),
  worker: {
    name: 'tothedata-redirect',
    compatibilityDate: '2026-12-27',
    entrypoint,
    domains: ['www.tothedata.org', 'go.tothedata.org'],
    env: {
      AE: {
        type: 'analytics-engine-dataset',
        name: 'tothedata_shortlink_clicks',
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
