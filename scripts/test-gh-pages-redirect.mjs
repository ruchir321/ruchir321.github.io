import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';

const ROOT_DIR = process.cwd();
const STUB_DIR = resolve(ROOT_DIR, 'dist-gh-pages');
const DIST_DIR = resolve(ROOT_DIR, 'dist');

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
    assert.ok(
      html.includes(`<link rel="canonical" href="${canonical}" />`),
      `${relFile} missing canonical link to ${canonical}`,
    );
    assert.ok(
      html.includes(`<meta http-equiv="refresh" content="0; url=${canonical}" />`),
      `${relFile} missing meta refresh to ${canonical}`,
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
