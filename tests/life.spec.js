const { test, expect } = require('@playwright/test');
const { setupGame } = require('./gameplay');
const { controlFrames } = require('./physics');

test.beforeEach(async ({page}) => controlFrames(page));
test.afterEach(async ({page}) => expect(await page.pageErrors()).toEqual([]));

async function play(page, {stage=0, life=1, openingBreak=false, scratch=false,
  pot=false, spare=false, meteor=false, black=false, help=false} = {}) {
  const abilities = { 1:{k:black?'black':'strength',l:1} };
  if (meteor) abilities[0]={k:'meteor',l:3};
  const balls = [
    {n:0,x:scratch?42:210,y:scratch?325:510},
    {n:1,x:pot?378:120,y:pot?325:100},
  ];
  if (spare) balls.push({n:2,x:160,y:150});
  await setupGame(page,{encounter:stage,life,openingBreak,abilities,balls});
  return page.evaluate(({meteorShotTest,help})=>{
    // Hold only the reward delay. The game still runs its own physics and handlers.
    const original=window.setTimeout;
    window.rewardsDue=[];
    window.setTimeout=(fn,ms,...args)=>{
      if(ms===1500) return rewardsDue.push(fn);
      return original(fn,ms,...args);
    };
    if(meteorShotTest) { meteor=true; setTarget({x:210,y:510}); }
    shoot();
    if(help) $('help').click();
    simulateTick();
    const first={rolling,strokes,ended};
    let ticks=1;
    while(rolling && ticks++<1600) simulateTick();
    if(rolling) throw Error('Shot failed to settle');
    return {first,ticks,strokes,ended,placing,modal,scratch,shotPots,
      due:rewardsDue.length,life:$('life').textContent,title:$('rewardTitle').textContent};
  },{meteorShotTest:meteor,help});
}

for (const [name,stage,life] of [['regular',0,2],['Warden',3,4],['Cryomancer',7,4]]) {
  test(name+' last Life scratch and clear resolves before death',async({page})=>{
    const result=await play(page,{stage,scratch:true,pot:true});
    expect(result).toMatchObject({strokes:life,life:life+' / 12',ended:false,
      placing:false,scratch:true,shotPots:1,modal:true,due:1});
    await page.evaluate(()=>rewardsDue.shift()());
    const choose=()=>page.locator('#choices button').first().click();
    if(stage===3) {
      await choose();
      await expect(page.locator('#rewardDesc')).toContainText('Recovered 4');
      await choose();
    }
    await choose();
    if(stage===7) await choose();
    expect(await page.evaluate(()=>[strokes,stage,ended,modal,placing])).toEqual(
      [life,stage===7?7:stage+1,stage===7,stage===7,false]);
    if(stage===7) {
      await expect(page.locator('#rewardTitle')).toHaveText('CRYOMANCER DEFEATED');
      await choose();
      expect(await page.evaluate(()=>[stage,strokes,ended,shots,potted])).toEqual([0,9,false,0,0]);
    }
  });
}

for (const [name,config,expected] of [
  ['dry death',{},0],
  ['scratch with a pot and remaining ball',{scratch:true,pot:true,spare:true},0],
  ['dry scratch once',{life:3,scratch:true},2],
  ['protected dry break',{openingBreak:true},1],
  ['break scratch',{openingBreak:true,scratch:true},0],
  ['dry opening Meteor',{openingBreak:true,meteor:true},0],
  ['scoring Meteor',{meteor:true,pot:true,spare:true},1],
  ['regular cap',{life:12,scratch:true,pot:true},12],
  ['Warden cap',{life:11,pot:true,stage:3},12],
  ['Cryomancer cap',{life:10,pot:true,stage:7},12],
]) {
  test(name,async({page})=>{
    const result=await play(page,config);
    expect(result).toMatchObject({strokes:expected,ended:expected===0,
      placing:name==='dry scratch once',due:config.pot&&!config.spare?1:0});
    if (!expected) expect(result.title).toBe('RUN OVER');
    if (config.meteor) expect(result.ticks).toBeGreaterThanOrEqual(62);
  });
}

test('last pot waits for active gravity and finish cannot replay',async({page})=>{
  const result=await play(page,{pot:true,black:true,scratch:true,life:3});
  expect(result.first).toEqual({rolling:true,strokes:3,ended:false});
  expect(result.ticks).toBeGreaterThanOrEqual(60);
  expect(await page.evaluate(()=>{finish();return [strokes,rewardsDue.length]})).toEqual([4,1]);
});

test('Help cannot consume a pending reward',async({page})=>{
  await play(page,{life:3,pot:true,help:true});
  await page.evaluate(()=>{
    if ($('rewardTitle').textContent==='Rules and powers') $('choices').firstChild.click();
    rewardsDue.shift()();
  });
  await expect(page.locator('#rewardTitle')).toHaveText('Choose your reward',{timeout:1000});
});

test('restart invalidates delayed clear and clears shot state',async({page})=>{
  await play(page,{life:3,pot:true,scratch:true});
  const state=await page.evaluate(()=>{
    start();
    rewardsDue.shift()();
    return [stage,strokes,shots,potted,shotPots,scratch,shotPowers.size,$('rewardTitle').textContent];
  });
  expect(state).toEqual([0,9,0,0,0,false,0,'Choose your first power']);
});

test('timeout waits for a late temporary effect but not carried gravity',async({page})=>{
  await setupGame(page,{life:1,openingBreak:false});
  const state=await page.evaluate(()=>{
    shoot();
    elapsed=25;
    gravity.push({i:0,t:.05,l:1,carry:0},{i:1,t:25,l:1,carry:0,persistent:true});
    balls[1].overMag=.1;
    simulateTick();
    const first=[rolling,strokes];
    for(let i=0;i<4;i++) simulateTick();
    const middle=[rolling,strokes];
    for(let i=0;i<3;i++) simulateTick();
    return [first,middle,rolling,strokes,ended];
  });
  expect(state).toEqual([[true,1],[true,1],false,0,true]);
});
test('Act II clears with ball 8 first and advances once through the real delay',async({page})=>{
  await setupGame(page,{encounter:5,life:1,openingBreak:false,balls:[
    {n:0,x:42,y:42},{n:8,x:378,y:325},{n:2,x:80,y:325}
  ]});
  const result=await page.evaluate(()=>{
    shoot();
    balls[1].vx=-120;
    simulateTick();
    const first=[shotPots,rolling,strokes,modal];
    for(let i=0;i<60 && rolling;i++) simulateTick();
    return [first,shotPots,strokes,ended,placing];
  });
  expect(result).toEqual([[1,true,1,false],2,2,false,false]);
  await expect(page.locator('#rewardTitle')).toHaveText('Choose your reward');
  const next=await page.evaluate(()=>{
    const choice=$('choices').firstChild;
    choice.click();
    choice.click();
    return [stage,strokes,live().length,breaking,modal,Object.keys(build).length];
  });
  expect(next).toEqual([6,2,9,true,false,1]);
});

test('death restart restores nine Life and one starting selection',async({page})=>{
  await play(page,{scratch:true});
  await page.locator('#choices button').click();
  await expect(page.locator('#rewardTitle')).toHaveText('Choose your first power');
  await page.locator('#choices button').first().click();
  expect(await page.evaluate(()=>[strokes,stage,ended,placing,breaking,shots,modal,
    Object.keys(build).length,$('healthDelta').textContent])).toEqual([9,0,false,false,true,0,false,1,'']);
});
for (const effect of ['gravity','magnet','jump','aftershock','refreshed magnet']) {
  test('settlement recovers from abnormal '+effect,async({page})=>{
    await setupGame(page,{life:3,openingBreak:false,abilities:{0:{k:'meteor',l:3}},
      balls:[{n:0,x:210,y:510},{n:1,x:210,y:100}]});
    const result=await page.evaluate(effect=>{
      meteor=effect==='jump';
      if (meteor) setTarget({x:210,y:510});
      shoot();
      elapsed=25;
      if (effect==='gravity') gravity.push({i:0,t:Infinity,l:1,carry:0});
      if (effect==='magnet') balls[1].overMag=Number.MAX_VALUE;
      if (effect==='jump') jump.t=NaN;
      if (effect==='aftershock') aftershock={x:210,y:510,t:NaN};
      for (let i=0;i<900 && rolling;i++) {
        if (effect==='refreshed magnet') balls[1].overMag=1.6;
        simulateTick();
      }
      const ticks=Math.round((elapsed-25)*60);
      const settled=[ticks,rolling,strokes,!!jump,!!aftershock,gravity.length,
        !!balls[1].overMag,balls.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.y))];
      if (!rolling) { shoot(); simulateTick(); }
      return [settled,shots,rolling,strokes];
    },effect);
    const ticks=effect==='refreshed magnet'?900:effect==='jump'?24:1;
    expect(result).toEqual([[ticks,false,2,false,false,0,false,true],2,false,1]);
  });
}
test('a full late Magnet refresh expires naturally before the deadline',async({page})=>{
  await setupGame(page,{life:3,openingBreak:false});
  const result=await page.evaluate(()=>{
    shoot();
    elapsed=25;
    balls[1].overMag=1.6;
    for(let i=0;i<95;i++) simulateTick();
    const active=rolling && balls[1].overMag>0;
    simulateTick();
    if(rolling) simulateTick(); // Allow countdown rounding at the boundary.
    return [active,rolling,balls[1].overMag,strokes];
  });
  expect(result).toEqual([true,false,0,2]);
});