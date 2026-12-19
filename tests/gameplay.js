// Playwright only. Browser callbacks access the classic script's lexical bindings.
// Each scenario gets a fresh document, including the game's ordinary startup.
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

async function setupGame(page, { seed = 42, ...scenario } = {}) {
  await page.addInitScript(initial => {
    let state = initial >>> 0;
    Math.random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }, seed);
  await page.goto('/index.html');
  await page.evaluate(config => {
    stage = config.encounter ?? 0;
    strokes = config.life ?? 9;
    build = config.abilities ?? {};
    modal = false;
    $('reward').style.display = 'none';
    rack();
    if (config.balls) {
      if (config.balls[0]?.n !== 0) throw Error('Place cue ball 0 first');
      balls = config.balls.map(({ n, x, y }) => ({ n, x, y, vx: 0, vy: 0 }));
      for (const [i, b] of balls.entries()) {
        if (balls.slice(0, i).some(a => Math.hypot(a.x - b.x, a.y - b.y) < 2 * R - 1e-6)) {
          throw Error('Overlapping fixture at ball ' + b.n);
        }
      }
    }
    if (config.covers) {
      panic = true;
      panicCovers = config.covers;
    }
    breaking = config.openingBreak ?? true;
    ui();
  }, scenario);
  if (await page.locator('#introGo').isVisible()) await page.locator('#introGo').click();

  async function snapshot() {
    return freeze(await page.evaluate(() => ({
      balls, abilities: build, life: strokes, encounter: stage, openingBreak: breaking,
      iceTarget, iceZone, panicCovers, meteorUsed, turn, modal,
      shots, potted, shotPots, scratch, rolling, placing, ended, blocked, warning,
      powers: Array.from(shotPowers), sizes, streak, bankCount, comboCount,
    })));
  }

  async function shootAndWait({ angle: radians, power, meteorTarget }) {
    const previous = await page.evaluate(input => {
      angle = input.radians;
      $('power').value = input.power;
      $('power').dispatchEvent(new Event('input'));
      if (input.meteorTarget) {
        $('meteor').click();
        if (!meteor) throw Error('Meteor unavailable');
        setTarget(input.meteorTarget);
      }
      // Invoke the release handler even when the legacy button is hidden.
      const before = shots;
      $('shoot').click();
      if (shots !== before + 1) throw Error('Game rejected the shot');
      return before;
    }, { radians, power, meteorTarget });
    await page.waitForFunction(before => shots === before + 1 && !rolling, previous,
      { timeout: 35000 });
    return snapshot();
  }

  return { snapshot, shootAndWait };
}

module.exports = { setupGame };
