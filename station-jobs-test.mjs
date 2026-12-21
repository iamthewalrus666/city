import assert from 'node:assert/strict'
import {Station,pt,spawn} from './station.ts'
import {car,landing2, timetable} from './station-train.ts'
import {Ledger,saveKey} from './station-save.ts'
import {jobs, JobBoard} from './station-jobs.ts'
import {Directions} from './station-routes.ts'
let value=''
const store={getItem:k=>k===saveKey?value:null,setItem:(k,v)=>{assert.equal(k,saveKey);value=v}}
const sim=new Station()
const ledger=new Ledger(store), board=new JobBoard(ledger)
assert.equal(ledger.data.money,650)
assert(!board.accept(jobs.at(-1),sim))
const queue=jobs.map(j=>j.id)
for (const id of queue){
 const j=jobs.find(j=>j.id===id)
 assert(board.accept(j,sim),id)
 assert(!board.accept(jobs[0],sim))
 const starting=ledger.data.money
 for(const group of j.groups){
    const reversed=group.slice().reverse()
    assert(board.select(reversed[0].target))
    for(const t of reversed){
      const p=t.target
      assert(new Directions(p).from(spawn))
      Object.assign(sim.player,pt(p.x,p.z+(p.z<-60?95.7:-95.7)))
      assert(!board.interact(sim))
      Object.assign(sim.player,pt(p.x,p.z))
      if(t.coach){
        sim.train.clock=timetable.open+1
        Object.assign(sim.player,landing2)
        assert(!board.interact(sim))
        Object.assign(sim.player,pt(car.doorX,car.z))
        assert(!board.interact(sim))
        sim.player.x=car.x
        sim.train.clock=timetable.depart
        assert(!board.interact(sim))
        sim.train.clock=timetable.open+2
      }
      assert(board.interact(sim),t.action)
      assert(!board.interact(sim))
      board.step(sim,4)
    }
 }
 assert(!board.job)
 assert.equal(ledger.data.money-starting,j.reward+(j.seconds?150:0))
 assert.equal(new Ledger(store).data.jobs[id],1)
}
assert.equal(board.count,jobs.length)
assert(board.accept(jobs[1],sim))
const before=ledger.data.money
Object.assign(sim.player,jobs[1].groups[0][0].target)
assert(board.interact(sim))
board.step(sim,99)
assert.equal(board.bonusTime,0)
Object.assign(sim.player,jobs[1].groups[1][0].target)
assert(board.interact(sim))
assert.equal(ledger.data.money-before,Math.round(jobs[1].reward*.4))
assert(board.accept(jobs[0],sim))
sim.phase='caught'
board.step(sim,.05)
assert(!board.job)
const fallback=new Ledger({getItem:()=>'{',setItem:()=>{throw Error('Quota')}})
fallback.credit(25)
assert.equal(fallback.data.money,675)
assert(!fallback.local)
console.log(jobs.length+' jobs, alternative order, train checks, bonuses, unlocks, replay and disk fallback passed')
