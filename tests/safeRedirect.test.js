const fs = require('fs');
const path = require('path');
const vm = require('vm');

// auth.js 是瀏覽器全域腳本，放進沙箱執行後取出 Auth
const source = fs.readFileSync(path.join(__dirname, '../public/js/auth.js'), 'utf8');
const ORIGIN = 'http://localhost:3001';
const Auth = vm.runInNewContext(`${source}\nAuth;`, { URL, window: { location: { origin: ORIGIN } } });

describe('Auth.safeRedirect', () => {
  it('should keep same-origin paths with query and hash', () => {
    expect(Auth.safeRedirect('/checkout')).toBe(`${ORIGIN}/checkout`);
    expect(Auth.safeRedirect('/orders/1?payment=success#top')).toBe(`${ORIGIN}/orders/1?payment=success#top`);
  });

  it('should fall back to / when empty', () => {
    expect(Auth.safeRedirect(null)).toBe('/');
    expect(Auth.safeRedirect('')).toBe('/');
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    '/\t/evil.example',
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    `blob:${ORIGIN}/uuid`,
    'http://localhost:3002/',
  ])('should reject %j', (target) => {
    expect(Auth.safeRedirect(target)).toBe('/');
  });

  it('should stay on this origin for dot-segment paths', () => {
    expect(new URL(Auth.safeRedirect('/.//evil.example')).origin).toBe(ORIGIN);
  });
});
