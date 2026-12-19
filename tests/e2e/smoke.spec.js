import { test, expect } from '@playwright/test';

const FLATS = ['f1', 'f2', 'f3', 'f5', 'f4', 'f7', 'finale'];
// headless Chromium refuses pointer lock; that message is the only error we accept
const benign = (t) => /pointer lock/i.test(t) || /favicon/i.test(t);

async function boot(page, id) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !benign(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => { if (!benign(e.message)) errors.push(e.message); });
  await page.goto(`/?flat=${id}`);
  await page.locator('#menu button', { hasText: 'START' }).click();
  await page.waitForFunction(() => window.__lotl?.G?.flat, null, { timeout: 15_000 });
  return errors;
}

// share of pixels that are not near-black, and how many distinct brightness levels there are
async function picture(page, buf) {
  return page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, levels = new Set(); let lit = 0;
    for (let i = 0; i < d.length; i += 16) { const y = (d[i] + d[i + 1] + d[i + 2]) / 3; if (y > 12) lit++; levels.add(y >> 3); }
    return { lit: lit / (d.length / 16), levels: levels.size };
  }, buf.toString('base64'));
}

for (const id of FLATS) {
  test(`${id} loads, renders a real picture and logs no errors`, async ({ page }, info) => {
    const errors = await boot(page, id);
    await page.waitForTimeout(2000);
    const shot = await page.screenshot({ path: info.outputPath(`${id}.png`) });
    const pic = await picture(page, shot);
    expect(errors, errors.join('\n')).toEqual([]);
    expect(pic.lit, `${id}: picture is black`).toBeGreaterThan(0.15);
    expect(pic.levels, `${id}: picture is flat`).toBeGreaterThan(6);
    expect(await page.evaluate(() => window.__lotl.G.level.id)).toBe(id);
  });
}

test('title card offers START, FLATS and SETTINGS and every flat is open', async ({ page }) => {
  await page.goto('/');
  for (const b of ['START', 'FLATS', 'SETTINGS']) await expect(page.locator('#menu button', { hasText: b })).toBeVisible();
  await page.locator('#menu button', { hasText: 'FLATS' }).click();
  await expect(page.locator('#menu button')).toHaveCount(FLATS.length + 1); // seven flats and BACK
});

test('F1 played to delivery: sink the wardrobe, fetch the shoe box, drop it in the crate', async ({ page }) => {
  const errors = await boot(page, 'f1');
  const won = await page.evaluate(async () => {
    const L = window.__lotl, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), F = L.G.flat, P = L.G.player, T = L.THREE, out = {};
    const face = (to) => { const dx = to.x - P.pos.x, dz = to.z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(to.y - (P.pos.y + 1.6), Math.hypot(dx, dz)); };
    const walkTo = async (key, test) => { L.input.keys.add(key); for (let i = 0; i < 100 && !test(); i++) await sleep(50); L.input.keys.delete(key); await sleep(250); };
    out.refusedAtStart = !F.request('raise', 'SHOEBOX');                    // already real: refused, no cost
    await walkTo('KeyW', () => P.pos.z < -1.8);
    L.input.pressed.add('KeyQ'); await sleep(700);                          // sink the wardrobe
    out.sunk = F.st.order.indexOf('WARDROBE') > F.st.order.indexOf('YOU');
    await walkTo('KeyW', () => P.pos.z < -3.4);                              // through its outline
    face(L.G.world.centerOf('SHOEBOX')); await sleep(500);
    L.input.clicked.add(0); await sleep(300); out.held = F.held;
    P.teleport({ x: 0.3, y: 0, z: 0.9 }, 0);
    face(L.G.world.taggedBoxes('crate')[0].getCenter(new T.Vector3())); await sleep(400);
    L.input.clicked.add(0); await sleep(400);
    out.delivered = F.delivered.join(); out.won = F.won; out.sorts = F.sorts;
    return out;
  });
  expect(errors).toEqual([]);
  expect(won).toMatchObject({ refusedAtStart: true, sunk: true, held: 'SHOEBOX', delivered: 'SHOEBOX', won: true, sorts: 1 });
});

test('settings persist across a reload and survive storage failing', async ({ page }) => {
  await page.goto('/');
  await page.locator('#menu button', { hasText: 'SETTINGS' }).click();
  const dither = page.locator('#settings label', { hasText: /^dither/ }).locator('input');
  await dither.uncheck();
  await page.reload();
  await page.locator('#menu button', { hasText: 'SETTINGS' }).click();
  await expect(page.locator('#settings label', { hasText: /^dither/ }).locator('input')).not.toBeChecked();
  // storage that throws must not stop the game from starting
  await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } }); });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?flat=f1');
  await page.locator('#menu button', { hasText: 'START' }).click();
  await page.waitForFunction(() => window.__lotl?.G?.flat);
  expect(errors).toEqual([]);
});
