'use strict';
const assert = require('node:assert/strict');
const home = require('node:os').homedir();
const { chromium } = require(home + '/.local/share/educat-playwright/node_modules/playwright');
const origin = process.argv[2];
assert.match(origin, /^https?:\/\/127\.0\.0\.1:[0-9]+$/);

async function browserFixture() {
  const b = await chromium.launch({
    executablePath: home + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
    chromiumSandbox: true
  });
  const errors = [], outside = [];
  async function open(actor, viewport) {
    const ctx = await b.newContext({ serviceWorkers: 'block', viewport });
    await ctx.route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      outside.push(route.request().url());
      return route.abort();
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(origin + '/#login');
    await page.getByRole('button', { name: 'Demo', exact: true }).click();
    await page.locator('dialog .educat-demo-row').filter({ has: page.getByText(actor, { exact: true }) }).click();
    await page.locator('header button[data-action="logout"]').waitFor();
    return { ctx, page };
  }
  return { b, open, errors, outside };
}

async function get(ctx, route) {
  const response = await ctx.request.get(origin + route);
  assert.equal(response.status(), 200, route);
  return response.json();
}

module.exports = { browserFixture, get, origin };
