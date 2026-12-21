const { test, expect } = require('@playwright/test');
const { setupGame } = require('./gameplay');
const { controlFrames } = require('./physics');

test('capture before a Warden shatter preserves displayed power order', async ({page}) => {
  await controlFrames(page);
  await setupGame(page, { abilities:{1:{k:'black',l:1}}, covers:{3:2},
    balls:[{n:0,x:210,y:510},{n:1,x:42,y:325},{n:2,x:347,y:325}] });
  const powers = await page.evaluate(() => {
    shoot();
    balls[2].vx=500;
    step(1/960);
    return [...shotPowers];
  });
  expect(powers).toEqual(['Black Hole','Shatter']);
});

test('simultaneous Overloads cannot target each other or re-enter', async ({page}) => {
  await controlFrames(page);
  await setupGame(page, { abilities:{
    1:{k:'overload',l:1},2:{k:'overload',l:1},3:{k:'black',l:2},4:{k:'strength',l:1}
  }, balls:[{n:0,x:210,y:510},{n:2,x:378,y:325},{n:1,x:42,y:325},
    {n:4,x:210,y:375},{n:3,x:210,y:275}] });
  const state = await page.evaluate(() => {
    const calls=[];
    const activate=overload;
    let active=false;
    overload=(b,i,l)=>{
      if(active) throw Error('Nested activation');
      active=true;
      calls.push(b.n);
      activate(b,i,l);
      active=false;
    };
    shoot();
    step(1/960);
    return {calls,shotPots,fields:gravity.map(a=>[a.exclude.n,a.l,a.t,a.carry]),
      effects:fx.map(f=>f.kind),sizes};
  });
  expect(state).toEqual({calls:[1,2],shotPots:2,fields:[[3,2,1.2,0],[3,2,1.2,0]],
    effects:['overload','overload'],sizes:Array(6).fill(29)});
});
test('contact separation captures once after the swept pass', async ({page}) => {
  await controlFrames(page);
  await setupGame(page, { abilities:{1:{k:'black',l:1}},
    balls:[{n:0,x:210,y:510},{n:1,x:54.1,y:325},{n:2,x:87.1,y:325}] });
  const result = await page.evaluate(() => {
    shoot();
    balls[2].vx=-400;
    step(1/960);
    const first=[shotPots,gravity.length,gravity[0]?.t];
    step(1/960);
    return [first,shotPots,gravity.length,gravity[0]?.t];
  });
  expect(result).toEqual([[1,1,1],1,1,1-1/960]);
});

test('Strength opens the same swept pass to Black Hole', async ({page}) => {
  await controlFrames(page);
  await setupGame(page,{abilities:{1:{k:'strength',l:3},2:{k:'black',l:3}},
    balls:[{n:0,x:210,y:510},{n:2,x:57,y:341},{n:1,x:42,y:310}]});
  const result=await page.evaluate(()=>{
    shoot();
    step(1/960);
    return [shotPots,sizes[2],gravity.length,gravity[0]?.t,gravity[0]?.carry,fx.map(f=>f.kind)];
  });
  expect(result).toEqual([2,38,1,1,1,['strength','black']]);
});