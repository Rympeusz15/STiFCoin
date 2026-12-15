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
export function apply(state,tx,{allowLegacy=false}={}) {
  if(tx.type==='token'){
    if(tx.action!=='transfer') throw Error('Nieznana operacja tokenowa.')
    if(!state.students.has(tx.sender)||!state.students.has(tx.recipient)) throw Error('Nadawca i odbiorca muszą być zarejestrowanymi uczniami.')
    if(tx.sender===tx.recipient) throw Error('Wybierz innego odbiorcę.')
    if(!Number.isSafeInteger(tx.amount)||tx.amount<=0) throw Error('Kwota musi być dodatnią liczbą całkowitą.')
    const expectedNumber=`T-${String(state.tokenTransfers.length+1).padStart(6,'0')}`
    if(tx.number!==expectedNumber||!Number.isSafeInteger(tx.time)||tx.time<=0) throw Error('Niepoprawny numer lub czas transferu.')
    const balance=state.tokenBalances.get(tx.sender)||0
    if(tx.amount>balance) throw Error('Niewystarczające środki w portfelu ucznia.')
    state.tokenBalances.set(tx.sender,balance-tx.amount)
    state.tokenBalances.set(tx.recipient,(state.tokenBalances.get(tx.recipient)||0)+tx.amount)
    state.tokenTransfers.push({number:tx.number,sender:tx.sender,recipient:tx.recipient,amount:tx.amount,time:tx.time,returnNumber:null})
    return
  }
  if(tx.type==='library') {
    const {action,student,book,studentName,bookTitle}=tx
    if(!['student','book','borrow','return'].includes(action)) throw Error('Nieznana operacja biblioteczna.')
    const validStudent=x=>typeof x==='string'&&(/^U-\d{7}$/.test(x)||(allowLegacy&&/^S-\d+$/.test(x)))
    const validBook=x=>typeof x==='string'&&(/^STIF-\d{7}$/.test(x)||(allowLegacy&&/^B-\d+$/.test(x)))
    if(action==='student') { if(!validStudent(student)) throw Error('Kod ucznia musi mieć format U-1234567.'); if(state.students.has(student)) throw Error('Uczeń już istnieje.'); state.students.set(student,studentName?.trim()||student); state.tokenBalances.set(student,state.tokenBalances.get(student)||0); return }
    if(action==='book') { if(!validBook(book)) throw Error('Kod książki musi mieć format STIF-1234567.'); if(state.books.has(book)) throw Error('Książka już istnieje.'); state.books.set(book,{title:bookTitle?.trim()||book,borrower:null}); return }
    if(!validStudent(student)||!validBook(book)||!state.students.has(student)||!state.books.has(book)) throw Error('Nie znaleziono ucznia lub książki albo kod ma zły format.')
    const item=state.books.get(book)
    if(action==='borrow') { if(item.borrower) throw Error('Ta książka jest już wypożyczona.'); item.borrower=student; return }
    if(item.borrower!==student) throw Error('Ta książka nie jest wypożyczona temu uczniowi.')
    item.borrower=null
    if(allowLegacy&&!tx.returnId)return
    const expected=`R-${String(state.returnCount+1).padStart(6,'0')}`
    if(tx.returnId!==expected||!Number.isSafeInteger(tx.time)||tx.time<=0) throw Error('Niepoprawny numer lub czas zwrotu.')
    state.returnCount++
    state.returns.push({number:tx.returnId,student,book,time:tx.time})
    if(state.treasury>0){
      const expectedTransfer={number:`T-${String(state.tokenTransfers.length+1).padStart(6,'0')}`,sender:'LIBRARY',recipient:student,amount:1,time:tx.time,returnNumber:tx.returnId}
      const reward=tx.rewardTransfer
      if(!reward||reward.number!==expectedTransfer.number||reward.sender!==expectedTransfer.sender||reward.recipient!==expectedTransfer.recipient||reward.amount!==expectedTransfer.amount||reward.time!==expectedTransfer.time||reward.returnNumber!==expectedTransfer.returnNumber) throw Error('Niepoprawny transfer nagrody za zwrot.')
      state.treasury--
      state.tokenBalances.set(student,(state.tokenBalances.get(student)||0)+1)
      state.tokenTransfers.push(expectedTransfer)
    }else if(tx.rewardTransfer) throw Error('Portfel biblioteki nie ma tokenów na nagrodę.')
    return
  }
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
  const state={free:cfg.initialUnits,accounts:new Map(),students:new Map(),books:new Map(),treasury:100,tokenBalances:new Map(),tokenTransfers:[],returns:[],returnCount:0}
  let prev=genesis(db.keys)
  db.blocks.forEach((b,i)=>{
    check(b,db.keys,prev,i+1)
    b.transfers.forEach(tx=>apply(state,tx,{allowLegacy:true}))
    prev=b.digest
  })
  const reserved=structuredClone(state)
  db.pending.forEach(tx=>apply(reserved,tx,{allowLegacy:true}))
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
