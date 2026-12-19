const { setupGame } = require('./gameplay');

const b = (n, x, y) => ({ n, x, y });
const spare = b(2, 120, 150);
const direct = [b(0, 210, 325), b(1, 320, 325)];
const travel = [b(0, 90, 440), b(1, 210, 140)];
const cases = [
  { name: 'travel', balls: travel, power: 12 },
  { name: 'collision', balls: [b(0, 90, 440), b(1, 175, 440)], power: 15 },
  { name: 'multi', balls: [b(0, 120, 325), b(1, 210, 325), b(2, 310, 325), b(3, 150, 150)], power: 35 },
  { name: 'cushion', balls: [b(0, 325, 440), b(1, 110, 130)], power: 18 },
  { name: 'pocket', balls: [...direct, spare], power: 25 },
  { name: 'bank', balls: [b(0, 90, 275.5), b(1, 120, 221.5), spare], power: 65, angle: -Math.atan(1.8) },
  { name: 'break', openingBreak: true, angle: -Math.PI / 2, power: 100 },
  { name: 'magnet', balls: [...direct, b(2, 340, 255)], abilities: { 1: { k: 'magnet', l: 1 } }, power: 25 },
  { name: 'black', balls: [...direct, b(2, 365, 265), b(3, 100, 100)], abilities: { 1: { k: 'black', l: 1 } }, power: 25 },
  { name: 'meteor', balls: [b(0, 210, 510), b(1, 310, 325), spare], abilities: { 0: { k: 'meteor', l: 3 } }, power: 25 },
  { name: 'cryo', encounter: 7, balls: [b(0, 140, 325), b(1, 220, 325), spare], power: 20 },
  { name: 'completion', balls: travel, power: 5 },
  { name: 'stall', balls: travel, power: 12 },
  { name: 'resume', balls: travel, power: 12 },
];

// Supply timestamps to the callback registered by the game. Leave other RAF users alone.
async function controlFrames(page) {
  await page.addInitScript(() => {
    const native = window.requestAnimationFrame.bind(window);
    let next;
    window.requestAnimationFrame = callback => {
      if (callback.name !== 'loop') return native(callback);
      if (next) throw Error('Duplicate game loop');
      next = callback;
      return 1;
    };
    window.sendFrame = time => {
      const run = next;
      next = null;
      run(time);
    };
  });
}

async function measure(page, scenario, fps) {
  await setupGame(page, { openingBreak: false, life: 5, seed: 42, ...scenario });
  return page.evaluate(({ scenario, fps }) => {
    // Skip only canvas painting while time is accelerated. The page owns all updates.
    draw = drawCelebration = () => {};
    let now = 1000;
    const frame = ms => window.sendFrame(now += ms);
    frame(0);
    const pulses = [];
    const originalPulse = pulse;
    pulse = (...args) => { pulses.push(elapsed); return originalPulse(...args); };
    if (scenario.name === 'cryo') {
      iceZone = true;
      turn = 3;
      balls[1].frozen = true;
      iceTarget = 2;
    }
    if (scenario.name === 'meteor') {
      $('meteor').click();
      setTarget({ x: 210, y: 325 });
    }
    angle = scenario.angle ?? 0;
    $('power').value = scenario.power;
    $('shoot').click();
    if (!rolling || shots !== 1 || pullReady()) throw Error('Shot did not start correctly');
    const motion = () => balls.map(o => [o.x, o.y, o.vx, o.vy]);
    for (let i = 0; i < fps / 5; i++) frame(1000 / fps);
    const sample = motion();
    const before = elapsed;
    if (scenario.name === 'stall') frame(2000);
    if (scenario.name === 'resume') {
      const visibility = hidden => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      };
      visibility(true);
      frame(1000);
      frame(2000);
      visibility(false);
      frame(5000);
    }
    const interruption = elapsed - before;
    const afterGap = motion();
    for (let i = 0; i < fps / 30; i++) frame(1000 / fps);
    const nextInterval = elapsed - before - interruption;
    for (let i = 0; rolling && i < 27 * fps; i++) frame(1000 / fps);
    if (rolling) throw Error('Unresolved shot');
    return {
      elapsed, sample, final: motion(), pulses, interruption,
      afterGap, nextInterval, sampleTime: before,
      outcome: {
        out: balls.filter(o => o.out).map(o => o.n), scratch, life: strokes,
        banks: shotBanks, combos: shotCombos, long: shotLong, empowered: shotEmpowered,
        powers: [...shotPowers], shots, pots: shotPots, meteorUsed, iceTarget, iceZone,
        frozen: balls.filter(o => o.frozen).map(o => o.n), ready: pullReady(),
        locked: pullEl.classList.contains('locked'), placing, modal,
        touched: balls.filter(o => o.touched).map(o => o.n),
      },
    };
  }, { scenario, fps });
}

module.exports = { cases, controlFrames, measure };
