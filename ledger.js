import {createHash, generateKeyPairSync, sign, verify, createPublicKey} from 'node:crypto'
import cfg from './genesis.json' with {type:'json'}

export const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex')
export function units(value) {
  if(typeof value !== 'string' || !/^\d{1,6}([.,]\d{1,5})?$/.test(value)) throw Error('Podaj kwotę z maksymalnie 5 miejscami po przecinku.')
  const [whole, fraction=''] = value.split(/[.,]/)
  const amount = Number(whole)*100000 + Number(fraction.padEnd(5,'0'))
  if(amount<=0 || amount>cfg.initialUnits) throw Error('Kwota poza zakresem.')
  return amount
}
export function generate() {
  return {keys:cfg.demoWeights.map(()=>generateKeyPairSync('ed25519').privateKey.export({format:'pem',type:'pkcs8'})),blocks:[],pending:[]}
}
function genesis(keys) {
  return hash([cfg,keys.map(k=>createPublicKey(k).export({format:'pem',type:'spki'}))])
}
export function apply(state,tx) {
  if(typeof tx.to!=='string'|| !/^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/.test(tx.to)) throw Error('Identyfikator musi mieć 2–32 znaki.')
  if(!Number.isSafeInteger(tx.amount)||tx.amount<=0||tx.amount>state.free) throw Error('Niewystarczające środki lub niepoprawna kwota.')
  state.free-=tx.amount
  state.accounts.set(tx.to,(state.accounts.get(tx.to)||0)+tx.amount)
}
export function check(block,keys,prev,height) {
  const {votes,digest,...body}=block
  if(body.prev!==prev || body.height!==height || hash(body)!==digest) throw Error('Niezgodny hash bloku.')
  const seen=new Set()
  let weight=0
  for(const {id,sig} of votes){
    if(!Number.isInteger(id)|| !keys[id] || seen.has(id) || !verify(null,Buffer.from(digest),createPublicKey(keys[id]),Buffer.from(sig,'base64'))) throw Error('Błąd podpisu.')
    seen.add(id)
    weight+=cfg.demoWeights[id]
  }
  if(weight*3<=cfg.demoWeights.reduce((a,b)=>a+b)*2) throw Error('Brak kworum.')
}
export function replay(db){
  if(db.keys.length!==cfg.demoWeights.length) throw Error('Niepoprawny zestaw kluczy.')
  const state={free:cfg.initialUnits,accounts:new Map()}
  let prev=genesis(db.keys)
  db.blocks.forEach((b,i)=>{
    check(b,db.keys,prev,i+1)
    b.transfers.forEach(tx=>apply(state,tx))
    prev=b.digest
  })
  const reserved=structuredClone(state)
  db.pending.forEach(tx=>apply(reserved,tx))
  return {state,prev,reserved}
}
export function produce(db,prev,time=Date.now()){
  const body={height:db.blocks.length+1,time,prev,transfers:db.pending}
  const digest=hash(body)
  const votes=db.keys.map((key,id)=>({id,sig:sign(null,Buffer.from(digest),key).toString('base64')}))
  const block={...body,digest,votes}
  check(block,db.keys,prev,body.height)
  return block
}
