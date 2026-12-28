import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT_DIR = process.cwd();
const STUB_DIR = resolve(ROOT_DIR, 'dist-gh-pages');
const DIST_DIR = resolve(ROOT_DIR, 'dist');

function runRedirectScript(scriptSource, pathname, search = '', hash = '') {
  let replacedWith = null;
  const sandbox = {
    window: {
      location: {
        pathname,
        search,
        hash,
        replace(url) {
          replacedWith = url;
        },
      },
    },
  };
  vm.runInNewContext(scriptSource, sandbox);
  return replacedWith;
}

void test('dist-gh-pages redirect stub preserves cname: null and canonical portfolio/civic routes', () => {
  assert.ok(existsSync(STUB_DIR), 'dist-gh-pages/ must exist (run npm run build:gh-redirect)');
  assert.equal(
    existsSync(join(STUB_DIR, 'CNAME')),
    false,
    'dist-gh-pages/ must NOT contain a CNAME file so GitHub Pages sibling sites remain live',
  );
  assert.ok(existsSync(join(STUB_DIR, '.nojekyll')), 'dist-gh-pages/.nojekyll missing');
  assert.ok(existsSync(join(STUB_DIR, 'redirect.js')), 'dist-gh-pages/redirect.js missing');
  assert.ok(existsSync(join(STUB_DIR, '404.html')), 'dist-gh-pages/404.html missing');

  const redirectJs = readFileSync(join(STUB_DIR, 'redirect.js'), 'utf8');
  assert.ok(redirectJs.includes('https://tothedata.org'), 'redirect.js must target tothedata.org');
  for (const sibling of ['/freight-flow/', '/world-bicycle-day/', '/Betting-Against-Beta/']) {
    assert.ok(redirectJs.includes(sibling), `redirect.js must guard sibling prefix ${sibling}`);
    assert.equal(
      existsSync(join(STUB_DIR, sibling.replace(/^\/|\/$/g, ''))),
      false,
      `dist-gh-pages/ must not overwrite sibling path ${sibling}`,
    );
  }

  // Runtime redirect.js behavior: preserve path + query + hash and never redirect sibling project sites
  assert.equal(
    runRedirectScript(redirectJs, '/wards/', '?ward=14', ''),
    'https://tothedata.org/wards/?ward=14',
  );
  assert.equal(
    runRedirectScript(redirectJs, '/episodes/', '?utm_source=ig', '#ep02'),
    'https://tothedata.org/episodes/?utm_source=ig#ep02',
  );
  assert.equal(
    runRedirectScript(redirectJs, '/projects/freight-flow/', '', ''),
    'https://tothedata.org/projects/freight-flow/',
  );
  assert.equal(runRedirectScript(redirectJs, '/freight-flow/', '', ''), null);
  assert.equal(runRedirectScript(redirectJs, '/freight-flow/data/freight-data.json', '', ''), null);
  assert.equal(runRedirectScript(redirectJs, '/world-bicycle-day/', '', ''), null);
  assert.equal(runRedirectScript(redirectJs, '/Betting-Against-Beta', '', ''), null);

  // 404.html must not unconditionally meta-refresh or declare root canonical (avoids racing redirect.js or breaking sibling 404s)
  const notFoundHtml = readFileSync(join(STUB_DIR, '404.html'), 'utf8');
  assert.ok(
    notFoundHtml.includes('<meta name="robots" content="noindex, follow" />'),
    '404.html missing noindex, follow robots directive',
  );
  assert.ok(
    notFoundHtml.includes('<script src="/redirect.js"></script>'),
    '404.html missing redirect.js',
  );
  assert.equal(
    notFoundHtml.includes('http-equiv="refresh"'),
    false,
    '404.html must rely on redirect.js rather than an unconditional meta refresh to /',
  );
  assert.equal(
    notFoundHtml.includes('rel="canonical"'),
    false,
    '404.html must not mark arbitrary 404 URLs canonical to /',
  );

  const expectedRoutes = [
    ['index.html', 'https://tothedata.org/'],
    ['projects/index.html', 'https://tothedata.org/projects/'],
    ['projects/ckan-mcp-server/index.html', 'https://tothedata.org/projects/ckan-mcp-server/'],
    ['resume/index.html', 'https://tothedata.org/resume/'],
    ['about/index.html', 'https://tothedata.org/about/'],
    ['writing/index.html', 'https://tothedata.org/writing/'],
    ['atlas/index.html', 'https://tothedata.org/atlas/'],
    ['wards/index.html', 'https://tothedata.org/wards/'],
    ['towers/index.html', 'https://tothedata.org/towers/'],
    ['episodes/index.html', 'https://tothedata.org/episodes/'],
    [
      'episodes/ep04-1987-zombie-permits/index.html',
      'https://tothedata.org/episodes/ep04-1987-zombie-permits/',
    ],
    ['methodology/index.html', 'https://tothedata.org/methodology/'],
    ['privacy/index.html', 'https://tothedata.org/privacy/'],
  ];

  for (const [relFile, canonical] of expectedRoutes) {
    const fullPath = join(STUB_DIR, relFile);
    assert.ok(existsSync(fullPath), `Missing redirect stub: dist-gh-pages/${relFile}`);
    const html = readFileSync(fullPath, 'utf8');
    assert.equal(
      html.includes('noindex'),
      false,
      `${relFile} must not combine noindex with rel="canonical"`,
    );
    assert.ok(
      html.includes(`<link rel="canonical" href="${canonical}" />`),
      `${relFile} missing canonical link to ${canonical}`,
    );
    assert.ok(
      html.includes(
        `<noscript>\n      <meta http-equiv="refresh" content="0; url=${canonical}" />\n    </noscript>`,
      ),
      `${relFile} missing <noscript> meta refresh fallback to ${canonical}`,
    );
    assert.ok(
      html.includes('<script src="/redirect.js"></script>'),
      `${relFile} missing redirect.js`,
    );
    assert.equal(
      /<script(?![^>]*\bsrc=)/i.test(html),
      false,
      `${relFile} must have zero inline JS`,
    );
    assert.equal(/\sstyle=/i.test(html), false, `${relFile} must have zero inline styles`);
  }

  // Ensure full dist/ site was untouched
  assert.ok(existsSync(join(DIST_DIR, 'index.html')), 'dist/index.html must remain intact');
  const distHome = readFileSync(join(DIST_DIR, 'index.html'), 'utf8');
  assert.equal(
    distHome.includes('http-equiv="refresh"'),
    false,
    'dist/index.html must serve the full portfolio, not a redirect stub',
  );
});
