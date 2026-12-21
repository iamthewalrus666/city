import assert from 'node:assert/strict'
import {playtest} from './play-session.mjs'
for (const touch of (process.env.PLAY_TOUCH?[true]:[false])){
 await playtest('jobs',async({p,shot,tap,tick,move,resize,start})=>{
  await shot('start')
  const press=key=>p.keyboard.press(key)
  const action=()=>touch?tap('#near-action'):press('e')
  const open=()=>touch?tap('#note-open'):press('n')
  await open()
  assert.equal(await p.locator('[data-job]').count(),7)
  await shot('board')
  await tap('[data-job=festival]')
  assert(await p.isDisabled('[data-accept]'))
  for(const [w,h] of [[320,568],[390,844],[568,320],[844,390],[1180,820],[820,1180]]){
    await resize(w,h)
    const clipped=await p.evaluate(()=>{
      const root=document.querySelector('#station-notes').getBoundingClientRect()
      const bad=[]
      for (const s of ['#note-sections','#note-exit','.note-options','.note-detail','[data-accept]']){
        const a=document.querySelector(s).getBoundingClientRect()
        if(a.left<root.left-1||a.top<root.top-1||a.bottom>root.bottom+1||a.right>root.right+1||a.height<22)bad.push(s)
      }
      return bad
    })
    assert.deepEqual(clipped,[],w+' layout')
    await shot('layout'+w)
  }
  await resize(touch?844:780,touch?390:466)
  await tap('[data-job=bookmark]')
  await tap('[data-accept]')
  await tick()
  await shot('pickup')
  assert.match(await p.innerText('#near-action'),/しおりを拾う/)
  await action();await tick()
  assert.match(await p.innerText('#note-active'),/定期券/)
  await shot('enroute')
  await move('d:8 w:10 d:3')
  await shot('return')
  assert(await p.isVisible('#near-action'))
  assert.match(await p.innerText('#near-action'),/しおりを返す/)
  await action();await tick()
  await shot('clear')
  assert.match(await p.innerText('#news'),/依頼達成/)
  assert.equal(await p.innerText('#note-balance'),'¥890')
  assert(!(await p.isVisible('#note-active')))
  await start()
  assert.equal(await p.innerText('#note-balance'),'¥890')
  await open()
  await tap('[data-job=reading]')
  assert(await p.isEnabled('[data-accept]'))
  await tap('[data-accept]');await tick()
  await open()
  await tap('[data-route=shop2]');await tick()
  assert.match(await p.innerText('#route-title'),/タリーズ/)
  await open()
  await tap('[data-abandon]')
  await tap('#note-exit');await tick()
  assert(!(await p.isVisible('#route-stop')))
 },{touch})
}
