import * as entrypoint from './src/index.ts' with { type: 'cf-worker' };

const config = {
  ...(process.env.CLOUDFLARE_ACCOUNT_ID ? { accountId: process.env.CLOUDFLARE_ACCOUNT_ID } : {}),
  worker: {
    name: 'tothedata-redirect',
    compatibilityDate: '2026-12-27',
    entrypoint,
    domains: ['www.tothedata.org', 'go.tothedata.org'],
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        headSamplingRate: 0.1,
      },
      traces: {
        enabled: true,
        headSamplingRate: 0.1,
      },
      issues: {
        enabled: true,
      },
    },
  },
} as const;

export default config;
