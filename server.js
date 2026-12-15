import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {generate,replay,produce,apply} from './ledger.js'

const host='127.0.0.1:8787', origin='http://'+host
const secret=randomBytes(32).toString('hex')
const file='data/local.json'
mkdirSync('data',{recursive:true,mode:0o700})
function save(data){
  writeFileSync(file+'.tmp',JSON.stringify(data),{mode:0o600})
  renameSync(file+'.tmp',file)
}
if(!existsSync(file)) save(generate())
let db=JSON.parse(readFileSync(file))
let {state,prev,reserved}=replay(db)
let integrityState={ok:true,checkedAt:Date.now(),error:null}
function verifyIntegrity(){
  try{
    const stored=JSON.parse(readFileSync(file,'utf8'))
    if(JSON.stringify(stored)!==JSON.stringify(db)) throw Error('Plik historii zmienił się poza serwerem.')
    replay(stored)
    integrityState={ok:true,checkedAt:Date.now(),error:null}
  }catch(e){integrityState={ok:false,checkedAt:Date.now(),error:e.message}}
  return integrityState
}
function assertIntegrity(){
  const result=verifyIntegrity()
  if(!result.ok) throw Error('Wykryto zmianę historii. Operacje zostały wstrzymane: '+result.error)
}
function commitPending(){
  if(db.pending.length===0)return
  assertIntegrity()
  const block=produce(db,prev)
  const updated={...db,blocks:[...db.blocks,block],pending:[]}
  save(updated)
  db=updated
  prev=block.digest
  state=reserved
  reserved=structuredClone(state)
}
function queueLibrary(input){
  assertIntegrity()
  const list=Array.isArray(input)?input:[input]
  if(!list.length||db.pending.length+list.length>10000) throw Error('Limit kolejki biblioteki wynosi 10000 operacji.')
  const candidate=structuredClone(reserved)
  const operations=list.map(tx=>{
    if(!tx||typeof tx!=='object'||Array.isArray(tx)) throw Error('Niepoprawna operacja biblioteczna.')
    const operation={...tx,type:'library'}
    if(operation.action==='return'){
      operation.returnId=`R-${String(candidate.returnCount+1).padStart(6,'0')}`
      operation.time=Date.now()
      operation.rewardTransfer=candidate.treasury>0?{number:`T-${String(candidate.tokenTransfers.length+1).padStart(6,'0')}`,sender:'LIBRARY',recipient:operation.student,amount:1,time:operation.time,returnNumber:operation.returnId}:null
    }
    apply(candidate,operation)
    return operation
  })
  const updated={...db,pending:[...db.pending,...operations]}
  save(updated);db=updated;reserved=candidate;commitPending()
  return {height:db.blocks.length,returns:operations.filter(tx=>tx.action==='return').map(tx=>({returnNumber:tx.returnId,transfer:candidate.tokenTransfers.find(item=>item.returnNumber===tx.returnId)||null}))}
}
function queueWalletTransfer(input){
  assertIntegrity()
  if(!input||typeof input!=='object'||Array.isArray(input)) throw Error('Niepoprawny transfer.')
  const candidate=structuredClone(reserved)
  const transaction={...input,type:'token',action:'transfer',number:`T-${String(candidate.tokenTransfers.length+1).padStart(6,'0')}`,time:Date.now()}
  apply(candidate,transaction)
  const updated={...db,pending:[...db.pending,transaction]}
  save(updated);db=updated;reserved=candidate;commitPending()
  return {height:db.blocks.length,transfer:candidate.tokenTransfers.at(-1)}
}
const html=readFileSync('index.html')
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!==origin)) return res.writeHead(403).end()
  if(req.url==='/' && req.method==='GET') return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html)
  if(req.headers['x-session']!==secret) return res.writeHead(403).end()
  res.setHeader('Content-Type','application/json')
  if(req.method==='GET' && req.url==='/state') return res.end(JSON.stringify({
    pending:db.pending.filter(tx=>tx.type==='library'),integrity:integrityState,
    students:[...state.students],books:[...state.books],tokenBalances:[...state.tokenBalances],treasury:state.treasury,tokenTransfers:state.tokenTransfers,returns:state.returns,
    height:db.blocks.length,blocks:db.blocks.slice(-20).reverse()
  }))
  if(req.method==='GET' && req.url==='/export') return res.end(JSON.stringify({blocks:db.blocks,students:[...state.students],books:[...state.books],tokenBalances:[...state.tokenBalances],treasury:state.treasury,tokenTransfers:state.tokenTransfers,returns:state.returns}))
  if(req.method!=='POST'||!['/library','/wallet'].includes(req.url)) return res.writeHead(404).end()
  try{
    let raw=''
    req.setEncoding('utf8')
    for await(const part of req){raw+=part;if(raw.length>1000000) throw Error('Lista jest zbyt duża.')}
    const body=JSON.parse(raw)
    const result=req.url==='/library'?queueLibrary(body):queueWalletTransfer(body)
    res.end(JSON.stringify(result))
  }catch(e){res.writeHead(400).end(JSON.stringify({error:e.code?'Nie udało się zapisać danych.':e.message}))}
}).listen(8787,'127.0.0.1',()=>{
  console.log('STiFCoin — otwórz prywatny link w przeglądarce:\n'+origin+'/#'+secret)
  if(db.pending.length)commitPending()
})
setInterval(verifyIntegrity,3000)
