const { test, expect } = require('@playwright/test');
const { setupGame } = require('./gameplay');
const { controlFrames } = require('./physics');

const cases = {
  pair: ['',''],
  holes: ['black','black'],
  growth: ['strength','strength'],
  mixed: ['strength','black'],
  overload: ['overload','black','strength','magnet','overload'],
  final: ['black','strength'],
  magnet: ['magnet','black'],
  meteor: ['black','strength'],
  carry: ['black'],
  duplicate: ['strength'],
};

async function run(page, name, fps) {
  const abilities = {};
  cases[name].forEach((k,i) => { if (k) abilities[i+1] = { k, l: 3 }; });
  if (['meteor','overload'].includes(name)) abilities[0] = { k:'meteor', l:3 };
  await setupGame(page, { abilities, seed: 71, life: 6 });
  return page.evaluate(({name,fps}) => {
    draw = () => {};
    const events = [];
    const original = sound;
    sound = (k,v) => { if (['pot','meteor','black','strength'].includes(k)) events.push(k); original(k,v); };
    let points = [[42,325],[378,325]];
    if (name === 'mixed') points = [[42,310],[57,341]];
    if (name === 'overload') points.push([210,150],[210,250],[42,42]);
    if (name === 'meteor') points = [[110,325],[310,325]];
    if (name === 'magnet') points = [[50,295],[135,325]];
    if (['carry','duplicate'].includes(name)) points.pop();
    if (name !== 'final') points.push([210,100]);
    balls = [[210,510],...points].map(([x,y],n)=>({x,y,n,vx:0,vy:0}));
    if (name === 'meteor') { meteor=true; setTarget({x:210,y:325}); }
    shoot();

    if (name === 'magnet') { balls[1].vy=200; balls[2].vx=-90; }
    if (name === 'carry') balls[1].bank=true;
    if (name === 'duplicate') { const queue=[]; capture(balls[1],42,325,queue); capture(balls[1],42,325,queue); resolveCaptures(queue); }
    let frame=0;
    sendFrame(0);
    const states=[];
    do {
      if (states.length) shoot();
      while (rolling && frame < fps*80) sendFrame(++frame*1000/fps);
      if (rolling) throw Error('Shot timeout');
      states.push({stage,strokes,modal,shots,potted,shotPots,streak,scratch,meteorUsed,
        effects:fx.map(f=>f.kind),events:[...events],powers:[...shotPowers],sizes:[...sizes],
        carry:gravity.map(a=>[a.i,a.l,a.carry,a.empowered]),
        positions:balls.map(b=>[b.n,!!b.out,+b.x.toFixed(4),+b.y.toFixed(4)])});
    } while (name==='carry' && states.length<3);
    return states;
  }, {name,fps});
}

const baseline = require('./abilities-baseline.json');
for (const name in cases) {
  test('ordered captures / ' + name, async ({ page }) => {
    await controlFrames(page);
    const expected = structuredClone(baseline[name]);
    if (name === 'duplicate') {
      expect(expected[0].shotPots).toBe(2);
      Object.assign(expected[0], { potted:1, shotPots:1, streak:1,
        events:['pot','strength'], effects:['strength'], sizes:[32,29,38,29,32,29] });
    }
    for (const fps of [60,30,120,60]) {
      expect(await run(page,name,fps), name+' at '+fps).toEqual(expected);
    }
  });
}

test('drain before encounter and run transitions', async ({ page }) => {
  await controlFrames(page);
  await run(page,'final',60);
  await page.evaluate(() => {
    stage++;
    modal=false;
    rack();
    step(1/960);
  });
  for (const reset of [false,true]) {
    const result = await page.evaluate(reset => {
      if (reset) { start(); step(1/960); }
      return [stage,potted,gravity.length,live().length,sizes];
    }, reset);
    expect(result).toEqual([reset?0:1,reset?0:2,0,7,Array(6).fill(29)]);
  }
});