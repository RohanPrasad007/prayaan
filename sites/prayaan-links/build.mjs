import { mkdir, readFile, writeFile } from 'node:fs/promises';

const source = await readFile(new URL('./index.html', import.meta.url), 'utf8');
const output = new URL('./dist/', import.meta.url);
// Use the same published APK as the hub. A stale deployment environment value
// must not send the Driver download page to an older build.
const apk = source.match(/id="app-download"[\s\S]*?href="([^"]+)"/)?.[1];
if (!apk || !/^https:\/\/expo\.dev\/artifacts\/eas\/[\w-]+\.apk$/.test(apk)) {
  throw new Error('Expected a direct Expo Android APK URL');
}
const html = source;
for (const host of ['vendor', 'fleet', 'driver', 'admin']) {
  const url =
    'https://prayaan-' +
    host +
    '.vercel.app/' +
    (host === 'driver' ? 'driver.html' : 'login');
  if (!html.includes(url)) throw new Error('Missing workspace link: ' + host);
}
// The public judge hub intentionally includes synthetic identities and sample
// media. Keep these sections in the built page; do not silently strip them.
for (const id of [
  'accounts',
  'account-list',
  'play-video',
  'app-download',
  'quickstart',
]) {
  if (!html.includes('id="' + id + '"'))
    throw new Error('Missing judge hub section: ' + id);
}
for (const account of [
  'buyer-a',
  'buyer-b',
  'seller-a',
  'seller-b',
  'fleet',
  'driver',
  'admin',
]) {
  if (!html.includes(account + '@judge.prayaan.invalid'))
    throw new Error('Missing judge account: ' + account);
}
if (/example\.com|localhost/i.test(html))
  throw new Error(
    'Replace local/sample workspace destinations with hosted links',
  );
await mkdir(output, { recursive: true });
await writeFile(new URL('./index.html', output), html);

const download = apk
  ? `<a class="portal" href="${apk}"><div class="portal-content"><h3>Download Prayaan Driver</h3><p>Standalone Android test APK</p><span class="portal-action">Download APK ↓</span></div></a>`
  : '<p>The next Android test build is being prepared. Please check back soon.</p>';
const driverPage =
  html
    .slice(0, html.indexOf('<body>'))
    .replace('Prayaan — Start the journey', 'Prayaan Driver — Android') +
  `<body>
<main class="container">
 <section class="guide">
 <h1>Prayaan Driver</h1>
 <p>Open this page on your Android phone to install the test app.</p>
 ${download}
 <p>Keep your existing app installed until any pending trip updates have synced. Sign in with your registered email.</p>
 </section>
</main><footer class="footer container"><a href="https://prayaan-links.vercel.app/">All Prayaan workspaces</a></footer></body></html>`;
await writeFile(new URL('./driver.html', output), driverPage);
