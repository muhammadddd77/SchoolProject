/**
 * Full Site Diagnostic — Gymnasium Asadullo Gulomov
 * Run: node diagnostics.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PASS = '\x1b[32m✓\x1b[0m';
const FAIL = '\x1b[31m✗\x1b[0m';
const WARN = '\x1b[33m⚠\x1b[0m';
let passed = 0, failed = 0, warnings = 0;

function ok(msg) { console.log(`  ${PASS} ${msg}`); passed++; }
function fail(msg) { console.log(`  ${FAIL} ${msg}`); failed++; }
function warn(msg) { console.log(`  ${WARN} ${msg}`); warnings++; }

function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }

console.log('\n\x1b[1m=== FULL SITE DIAGNOSTIC ===\x1b[0m\n');

const html = read('index.html');
const js   = read('script.js');
const css  = read('style.css');
const usesReactEntry = /<script\s+type=["']module["'][^>]*src=["'](?:\.\/)?src\/main\.jsx["']/.test(html);

// ── 1. Core Files ─────────────────────────────────────────────────────────────
console.log('\x1b[1m[1] Core Files\x1b[0m');
const coreFiles = [
  'index.html', 'style.css', 'script.js',
  'src/main.jsx', 'src/App.jsx', 'src/index.css',
  'src/context/ThemeContext.jsx', 'src/context/LanguageContext.jsx',
  'src/data/translations.js', 'package.json', 'vite.config.js', '.gitignore'
];
coreFiles.forEach(f => exists(f) ? ok(f) : fail(`MISSING: ${f}`));

// ── 2. React Components ───────────────────────────────────────────────────────
console.log('\n\x1b[1m[2] React Components\x1b[0m');
// Get actual component files
const compDir = path.join(ROOT, 'src/components');
if (fs.existsSync(compDir)) {
  const files = fs.readdirSync(compDir);
  ok(`Found ${files.length} components: ${files.map(f => f.replace('.jsx','')).join(', ')}`);
  // Check App.jsx imports match
  const app = read('src/App.jsx');
  const importedComponents = [...app.matchAll(/import\s+(?:\{\s*)?(\w+)/g)].map(m => m[1]);
  ok(`App.jsx imports: ${importedComponents.join(', ')}`);
} else {
  fail('src/components/ directory missing');
}

if (usesReactEntry) {
  ok('React entry is mounted from index.html');
} else {
  warn('Static index.html + script.js is the active site; src/ is currently an unmounted parallel implementation');
}

// ── 3. Images ─────────────────────────────────────────────────────────────────
console.log('\n\x1b[1m[3] Images Referenced in index.html\x1b[0m');
const imgMatches = [...html.matchAll(/src="images\/([^"]+)"/g)];
const imgSet = new Set(imgMatches.map(m => m[1]));
let imgFailed = 0;
imgSet.forEach(img => {
  const f = `images/${img}`;
  if (exists(f)) ok(f);
  else { fail(`MISSING IMAGE: ${f}`); imgFailed++; }
});
if (imgSet.size === 0) warn('No images found in index.html src="images/..."');

// ── 4. i18n Keys ──────────────────────────────────────────────────────────────
console.log('\n\x1b[1m[4] i18n Keys vs script.js translations\x1b[0m');
const i18nKeys = [...new Set([...html.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]))];

// Keys in script.js are stored as bare property names: `badge_admission: "..."`
let missingKeys = [];
i18nKeys.forEach(key => {
  // Look for `key:` or `key :` as an object property
  const re = new RegExp(`\\b${key}\\s*:`);
  if (!re.test(js)) missingKeys.push(key);
});

if (missingKeys.length === 0) {
  ok(`All ${i18nKeys.length} i18n keys found in script.js`);
} else {
  warn(`${i18nKeys.length - missingKeys.length}/${i18nKeys.length} keys OK; missing: ${missingKeys.join(', ')}`);
  missingKeys.forEach(k => fail(`Missing i18n key: ${k}`));
}

// ── 5. Theme System ───────────────────────────────────────────────────────────
console.log('\n\x1b[1m[5] Theme System\x1b[0m');

js.includes('gymnasium-theme')      ? ok('script.js: gymnasium-theme localStorage key') : fail('Missing gymnasium-theme in script.js');
html.includes('gymnasium-theme')    ? ok('index.html: gymnasium-theme FOUC prevention') : warn('No gymnasium-theme FOUC script in <head>');
html.includes('themeToggleBtn')     ? ok('index.html: #themeToggleBtn') : fail('Missing #themeToggleBtn in index.html');
html.includes('mobileThemeToggleBtn') ? ok('index.html: #mobileThemeToggleBtn') : fail('Missing #mobileThemeToggleBtn');
css.includes('[data-theme="dark"]') ? ok('style.css: dark theme rules') : fail('Missing dark theme in style.css');
css.includes('[data-theme="light"]')? ok('style.css: light theme rules') : fail('Missing light theme in style.css');
css.includes('.theme-toggle-btn')   ? ok('style.css: .theme-toggle-btn styled') : fail('Missing .theme-toggle-btn');

const themeCtx = read('src/context/ThemeContext.jsx');
themeCtx.includes('gymnasium-theme') ? ok('ThemeContext.jsx: gymnasium-theme key') : fail('ThemeContext.jsx missing gymnasium-theme');
themeCtx.includes('toggleTheme')    ? ok('ThemeContext.jsx: toggleTheme exported') : fail('ThemeContext.jsx missing toggleTheme');

const mainJsx = read('src/main.jsx');
mainJsx.includes('ThemeProvider')   ? ok('main.jsx: ThemeProvider wraps app') : fail('main.jsx missing ThemeProvider');

// ── 6. Language System ────────────────────────────────────────────────────────
console.log('\n\x1b[1m[6] Language System\x1b[0m');
js.includes('gymnasium-language')   ? ok('script.js: gymnasium-language localStorage key') : fail('Missing gymnasium-language in script.js');
js.includes("ru")                   ? ok('script.js: RU language block') : fail('Missing RU lang');
js.includes("tj")                   ? ok('script.js: TJ language block') : fail('Missing TJ lang');
js.includes("en")                   ? ok('script.js: EN language block') : fail('Missing EN lang');

// ── 7. Mobile Dock ────────────────────────────────────────────────────────────
console.log('\n\x1b[1m[7] Mobile Dock & UI\x1b[0m');
html.includes('dock')               ? ok('index.html: dock element exists') : fail('Missing dock in index.html');
const dockLinks = [...html.matchAll(/class="dock-item/g)].length;
dockLinks >= 4 ? ok(`Dock has ${dockLinks} items (≥4)`) : warn(`Dock has only ${dockLinks} items`);
css.includes('floating-insta')      ? ok('style.css: .floating-insta defined') : warn('No .floating-insta in style.css');
css.includes('max-width: 500px')    ? ok('style.css: ≤500px mobile breakpoint') : fail('Missing ≤500px mobile breakpoint');

// ── 8. Hero Image Arc Fix ─────────────────────────────────────────────────────
console.log('\n\x1b[1m[8] Hero Image Border & Glow Fix\x1b[0m');
(css.includes('rgba(214, 173, 88') || css.includes('rgba(214,173,88'))
  ? ok('style.css: gold border/shadow on hero-image') : fail('Missing gold color on .hero-image');
css.includes('heroGlow')            ? ok('style.css: heroGlow keyframe animation') : fail('Missing heroGlow animation');
css.includes('.hero-image-wrap::before') ? ok('style.css: ::before ambient glow') : fail('Missing ::before on hero-image-wrap');
css.includes('.hero-image-wrap::after')  ? ok('style.css: ::after decorative ring') : fail('Missing ::after on hero-image-wrap');

const srcCss = read('src/index.css');
srcCss.includes('heroGlow')         ? ok('src/index.css: heroGlow animation') : fail('Missing heroGlow in src/index.css');
srcCss.includes('rgba(214, 173, 88') ? ok('src/index.css: gold border on hero-image') : fail('Missing gold border in src/index.css');

// ── 9. Git ────────────────────────────────────────────────────────────────────
console.log('\n\x1b[1m[9] Git\x1b[0m');
exists('.git')      ? ok('.git directory exists') : fail('Missing .git directory');
exists('.gitignore')? ok('.gitignore exists') : fail('Missing .gitignore');
const gitignore = read('.gitignore');
gitignore.includes('node_modules') ? ok('.gitignore: node_modules ignored') : fail('.gitignore missing node_modules');
gitignore.includes('dist')         ? ok('.gitignore: dist/ ignored') : warn('.gitignore should ignore dist/');

// ── 10. package.json & Dependencies ───────────────────────────────────────────
console.log('\n\x1b[1m[10] package.json & Dependencies\x1b[0m');
const pkg = JSON.parse(read('package.json'));
pkg.dependencies?.react        ? ok(`react@${pkg.dependencies.react}`) : fail('Missing react dependency');
pkg.dependencies?.['react-dom']? ok(`react-dom@${pkg.dependencies['react-dom']}`) : fail('Missing react-dom');
pkg.devDependencies?.vite      ? ok(`vite@${pkg.devDependencies.vite} (devDep)`) : fail('Missing vite devDependency');
if (exists('node_modules/vite/bin/vite.js')) {
  ok('node_modules/vite/bin/vite.js installed');
} else if (usesReactEntry) {
  fail('Vite runtime is incomplete (run npm install before using npm run dev/build)');
} else {
  warn('Vite runtime is incomplete, but it does not block the active static site (index.html + script.js)');
}
exists('node_modules/react')   ? ok('node_modules/react installed') : fail('react not installed');

// ── Summary ───────────────────────────────────────────────────────────────────
console.log('\n' + '─'.repeat(52));
console.log(`\x1b[1mRESULT: \x1b[32m${passed} passed\x1b[0m, \x1b[31m${failed} failed\x1b[0m, \x1b[33m${warnings} warnings\x1b[0m`);
console.log('─'.repeat(52) + '\n');

if (failed === 0) {
  console.log('\x1b[32m🎉 All checks passed! Site is ready.\x1b[0m\n');
} else {
  console.log('\x1b[31m⚠  Fix the failures above before deploying.\x1b[0m\n');
}

process.exit(failed > 0 ? 1 : 0);
