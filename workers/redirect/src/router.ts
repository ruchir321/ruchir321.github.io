const CANONICAL_ORIGIN = 'https://tothedata.org';
const FALLBACK_SHORTLINK_TARGET = 'https://tothedata.org/?utm_source=shortlink&utm_medium=fallback';

/**
 * Campaign shortlinks for go.tothedata.org (21 original slugs + 7 EP04 slugs + 4 FS01/RR01 slugs).
 * `/ig` targets the Toronto Civic Atlas hub at `/atlas/`; all HTML destinations
 * include canonical trailing slashes to eliminate secondary 307 redirect hops.
 */
export const SHORTLINK_MAP: Readonly<Record<string, string>> = Object.freeze({
  '/': 'https://tothedata.org/?utm_source=shortlink&utm_medium=go&utm_campaign=home',
  '/ig': 'https://tothedata.org/atlas/?utm_source=instagram&utm_medium=bio&utm_campaign=profile',
  '/wards':
    'https://tothedata.org/wards/?utm_source=social&utm_medium=link&utm_campaign=ward-lookup',
  '/towers':
    'https://tothedata.org/towers/?utm_source=social&utm_medium=link&utm_campaign=condo-towers',
  '/episodes':
    'https://tothedata.org/episodes/?utm_source=social&utm_medium=link&utm_campaign=episodes',
  '/pdf': 'https://tothedata.org/downloads/2026-Toronto-25-Ward-Data-Receipt.pdf',
  '/ep01':
    'https://tothedata.org/wards/?utm_source=social&utm_medium=social&utm_campaign=ep01-311-wrapped',
  '/ep01-ig':
    'https://tothedata.org/wards/?utm_source=instagram&utm_medium=social&utm_campaign=ep01-311-wrapped',
  '/ep01-yt':
    'https://tothedata.org/wards/?utm_source=youtube&utm_medium=social&utm_campaign=ep01-311-wrapped',
  '/ep02':
    'https://tothedata.org/episodes/?utm_source=social&utm_medium=social&utm_campaign=ep02-ttc-delays#ep02',
  '/ep02-ig':
    'https://tothedata.org/episodes/?utm_source=instagram&utm_medium=social&utm_campaign=ep02-ttc-delays#ep02',
  '/ep02-yt':
    'https://tothedata.org/episodes/?utm_source=youtube&utm_medium=social&utm_campaign=ep02-ttc-delays#ep02',
  '/ep03':
    'https://tothedata.org/towers/?utm_source=social&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  '/ep03-ig':
    'https://tothedata.org/towers/?utm_source=instagram&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  '/ep03-yt':
    'https://tothedata.org/towers/?utm_source=youtube&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  '/ep03-bsky':
    'https://tothedata.org/towers/?utm_source=bluesky&utm_medium=social&utm_campaign=ep03-vertical-condo-hotels',
  '/ep04':
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=social&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  '/ep04-ig':
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=instagram&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  '/ep04-yt':
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=youtube&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  '/ep04-bsky':
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=bluesky&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  '/ep04-th':
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=threads&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  '/ep04-pin':
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=pinterest&utm_medium=social&utm_campaign=ep04-1987-zombie-permits',
  '/ep04-sub':
    'https://tothedata.org/episodes/ep04-1987-zombie-permits/?utm_source=substack&utm_medium=newsletter&utm_campaign=ep04-1987-zombie-permits',
  '/fs01':
    'https://tothedata.org/wards/?utm_source=social&utm_medium=social&utm_campaign=fs01-housing-entitlement-starts',
  '/fs01-ig':
    'https://tothedata.org/wards/?utm_source=instagram&utm_medium=social&utm_campaign=fs01-housing-entitlement-starts',
  '/rr01':
    'https://tothedata.org/episodes/?utm_source=social&utm_medium=social&utm_campaign=rr01-holiday-excess-garbage',
  '/rr01-ig':
    'https://tothedata.org/episodes/?utm_source=instagram&utm_medium=social&utm_campaign=rr01-holiday-excess-garbage',
  '/privacy': 'https://tothedata.org/privacy/',
  '/terms': 'https://tothedata.org/terms/',
  '/methodology': 'https://tothedata.org/methodology/',
  '/corrections': 'https://tothedata.org/corrections/',
  '/editorial-standards': 'https://tothedata.org/editorial-standards/',
});

function normalizeCanonicalPathname(pathname: string): string {
  if (!pathname || pathname === '/' || pathname.endsWith('/')) {
    return pathname || '/';
  }
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
  if (lastSegment.includes('.')) {
    return pathname;
  }
  return `${pathname}/`;
}

function normalizeShortlinkPath(pathname: string): string {
  const lowered = pathname.toLowerCase();
  if (lowered === '/' || lowered === '') {
    return '/';
  }
  return lowered.replace(/\/+$/, '');
}

function redirectResponse(location: string, status: 301 | 302): Response {
  return new Response(null, {
    status,
    headers: {
      Location: location,
      'Cache-Control': status === 301 ? 'public, max-age=86400' : 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
}

export interface RedirectEnv {
  AE?: {
    writeDataPoint(event?: { blobs?: string[]; doubles?: number[]; indexes?: string[] }): void;
  };
}

export function handleRedirectRequest(request: Request, env?: RedirectEnv): Response {
  const url = new URL(request.url);
  const hostname = url.hostname.toLowerCase();

  if (hostname === 'go.tothedata.org') {
    const slug = normalizeShortlinkPath(url.pathname);
    const matchedTarget = Object.hasOwn(SHORTLINK_MAP, slug) ? SHORTLINK_MAP[slug] : undefined;
    const matched = Boolean(matchedTarget);
    const destination = matchedTarget ?? FALLBACK_SHORTLINK_TARGET;
    const normalizedSlugOrFallback = matchedTarget
      ? slug === '/'
        ? 'home'
        : slug.replace(/^\//, '')
      : 'fallback';

    try {
      const ae = env?.AE;
      if (ae && typeof ae.writeDataPoint === 'function') {
        const destinationUrl = new URL(destination);
        const utmSource = destinationUrl.searchParams.get('utm_source') ?? '';
        const utmMedium = destinationUrl.searchParams.get('utm_medium') ?? '';
        const utmCampaign = destinationUrl.searchParams.get('utm_campaign') ?? '';
        const utmContent = destinationUrl.searchParams.get('utm_content') ?? '';

        ae.writeDataPoint({
          blobs: [
            normalizedSlugOrFallback,
            utmSource,
            utmMedium,
            utmCampaign,
            utmContent,
            matched ? '1' : '0',
            'go.tothedata.org',
          ],
          doubles: [1],
          indexes: [normalizedSlugOrFallback],
        });
      }
    } catch {
      // Fail open so analytics issues never break a 302 redirect.
    }

    console.log(
      JSON.stringify({
        event: 'shortlink_redirect',
        host: 'go.tothedata.org',
        slug: matchedTarget ? slug : 'fallback',
        matched,
        destination,
        status: 302,
        method: request.method,
      }),
    );

    return redirectResponse(destination, 302);
  }

  if (hostname === 'www.tothedata.org') {
    const normalizedPath = normalizeCanonicalPathname(url.pathname);
    const destination = `${CANONICAL_ORIGIN}${normalizedPath}${url.search}${url.hash}`;
    return redirectResponse(destination, 301);
  }

  return redirectResponse(`${CANONICAL_ORIGIN}/`, 302);
}
