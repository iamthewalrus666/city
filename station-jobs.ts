import {type Station, type Pos, dist, line, lower} from './station.ts'
import {places,placeName,type Place} from './station-routes.ts'
import {aboard,car,inCoach} from './station-train.ts'
import {Ledger,amount} from './station-save.ts'
export const stop=(id:string)=>{
  const target=places.find(p=>p.id===id)
  if(!target)throw Error('Unknown stop '+id)
  return target
}
export function reachable(sim:Station,p:Pos,r=1.8){
  const a=sim.player
  return !a.stair&&!inCoach(a)&&lower(a)===lower(p)&&dist(a,p)<=r&&line(a,p,.245)
}
function task(id:string,action:string,after:string,coach=false){
  const target=stop(id)
  return {target, name:placeName(target),action,after,coach}
}
type Task=ReturnType<typeof task>
export type Job={id:string;title:string;client:string;story:string;reward:number;needs:number;groups:Task[][];seconds?:number}
export const jobs: Job[]=[
  {id:'bookmark',title:'桜色のしおり',client:'通学中の読書家',reward:240,needs:0,
    story:'鐘のそばに、桜のしおりを置き忘れました。東側の定期券うりばで待っています。',
    groups:[[task('clock','しおりを拾う','しおりを見つけた。定期券うりばへ。')],[task('pass','しおりを返す','「これ、卒業の記念なんです！」')]]},
  {id:'bouquet',title:'開演前の花束',client:'舞台の進行係',reward:420,needs:0,seconds:28,
    story:'南改札の花屋に、白い花束を頼みました。ピアノの横まで、開演前に届くとうれしいな。',
    groups:[[task('shop14','花束を受け取る','花束を預かった。南西の音楽広場へ。')],[task('arts','花束を届ける','「花も音も、そろいました！」')]]},
  {id:'reading',title:'回廊の読書会',client:'本棚の管理人',reward:660,needs:1,
    story:'本とコーヒーを一つずつお願い。どちらを先に受け取っても大丈夫です。アクタの赤い本棚で会いましょう。',
    groups:[[task('shop9','短編集を受け取る','短編集を預かった。'),task('shop2','コーヒーを受け取る','温かいコーヒーを預かった。')],[task('library','読書会に届ける','「最初の一杯はあなたの分です」')]]},
  {id:'bakery',title:'踏切の向こう',client:'自転車の整備士',reward:760,needs:1,seconds:38,
    story:'南西口のバス乗り場に工具が届いたよ。南踏切の係に確認を頼んで、南東の駐輪場まで持ってきて。',
    groups:[[task('bus','工具箱を受け取る','南踏切で受取票に印をもらおう。')],[task('crossing','受取票を見せる','確認済み。東の駐輪場へ。')],[task('cycle','工具箱を渡す','「これで最後の一台が直せるよ」')]]},
  {id:'taxi',title:'北口からの差し入れ',client:'タクシーの運転手',reward:910,needs:2,
    story:'甲風園の乗り場で引換券を渡すよ。宝塚方面のパン屋で焼き菓子を受け取って、7号線で待つ娘に届けてほしい。',
    groups:[[task('taxi','引換券を預かる','宝塚方面のパン屋へ。')],[task('shop17','焼き菓子と交換','7号線の乗車側に向かおう。')],[task('7','焼き菓子を渡す','「父の好きな味、一緒に食べます」')]]},
  {id:'train',title:'えんじの列車の忘れ物',client:'北改札の駅員',reward:1100,needs:2,
    story:'2号線に停まる列車の座席に青いかばんがあるそうです。緑のランプで乗り、通路を東へ。北の有人改札にお届けください。',
    groups:[[task('2','青いかばんを拾う','北改札の駅員に渡そう。',true)],[task('staff','かばんを預ける','「持ち主から、今ちょうど連絡が！」')]]},
  {id:'festival',title:'三つの広場と一つの鐘',client:'まちの音楽祭 実行委員',reward:1600,needs:4,
    story:'大時計の下で楽譜を受け取ったら、噴水の庭と音楽広場で演奏の順番を確認して、カリヨンの鐘まで戻ってきてください。',
    groups:[[task('acta','楽譜を受け取る','二つの広場を回ろう。')],[task('gardens','庭の開演時刻を確認','噴水の庭は午後の部。'),task('arts','ピアノの曲順を確認','音楽広場のピアノは一番手。')],[task('clock','進行表を完成させる','「街じゅうに音楽を届けよう！」')]]},
]
export const bagPos={x:car.x,z:car.z}
export const jobSize=(j:Job)=>j.groups.flat().length
export class JobBoard{
  readonly ledger:Ledger
  job?:Job
  group=0
  done=0
  elapsed=0
  remaining:Task[]=[]
  target?:Task
  constructor(ledger:Ledger){this.ledger=ledger}
  get count(){return Object.keys(this.ledger.data.jobs).length}
  get bonusTime(){return this.job?.seconds===undefined||this.done===0?undefined:Math.max(0,this.job.seconds-this.elapsed)}
  price(j:Job){return Math.round((this.ledger.data.jobs[j.id]?j.reward*.4:j.reward)*this.ledger.factor('work'))}
  accept(j:Job,sim:Station){
    if(this.job||!jobs.includes(j)||j.needs>this.count||sim.phase!=='calm')return false
    this.job=j
    this.remaining=j.groups[0].slice()
    this.target=this.remaining[0]
    return true
  }
  cancel(){
    this.job=undefined
    this.group=this.done=this.elapsed=0
    this.remaining=[]
    this.target=undefined
  }
  select(p:Place){
    const task=this.remaining.find(t=>t.target===p)
    if(!task)return false
    this.target=task
    return true
  }
  nearby(sim:Station){
    if(!this.job||sim.phase!=='calm'||sim.train.returning)return
    return this.remaining.find(t=>t.coach?aboard(sim.player)&&sim.train.open&&dist(sim.player,bagPos)<1.65:reachable(sim,t.target))
  }
  step(sim:Station,dt:number){
    if(!this.job)return
    if(sim.phase==='caught')this.cancel()
    else if(this.done)this.elapsed+=dt
  }
  interact(sim:Station){
    const t=this.nearby(sim), j=this.job
    if(!j||!t)return false
    this.done++
    this.remaining.splice(this.remaining.indexOf(t),1)
    if(!this.remaining.length&&++this.group<j.groups.length)this.remaining=j.groups[this.group].slice()
    this.target=this.remaining[0]
    if(!this.target){
      const bonus=(this.bonusTime??0)>0?150:0
      const earnings=this.price(j)+bonus
      this.ledger.data.jobs[j.id]=Math.min(9999,(this.ledger.data.jobs[j.id]??0)+1)
      const value=this.ledger.credit(earnings)
      this.cancel()
      sim.announce('依頼達成　＋'+amount(value)+(bonus?'（速達込み）':'')+'　'+t.after,4.6)
      sim.onSound(988,.38)
    }else{
      sim.announce(t.after,2.3)
      sim.onSound(740,.16)
    }
    return true
  }
}
