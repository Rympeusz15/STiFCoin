import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,units,apply,produce,replay} from './ledger.js'

function commit(db) {
 const block=produce(db,replay(db).prev)
 db.blocks.push(block)
 db.pending=[]
 return block
}
test('Pięć miejsc i limit podaży',()=>{
 assert.equal(units('0,00001'),1)
 assert.equal(units('100000'),10000000000)
 for(const v of ['0','-1','1.000001','1e3','100000.00001','',NaN]) assert.throws(()=>units(v))
})
test('Rezerwacja i odtworzenie salda po restarcie',()=>{
 const db=generate()
 db.pending.push({to:'Ola',amount:1})
 const {reserved,state}=replay(db)
 assert.equal(state.free,10000000000)
 assert.equal(reserved.free,9999999999)
 assert.throws(()=>apply(reserved,{to:'Ola',amount:10000000000}))
 commit(db)
 const result=replay(JSON.parse(JSON.stringify(db))).state
 assert.equal(result.free+result.accounts.get('Ola'),10000000000)
})
test('Bloki puste i ciągłość',()=>{
 const db=generate(), first=commit(db), second=commit(db)
 assert.equal(first.transfers.length,0)
 assert.equal(second.prev,first.digest)
 db.blocks.shift()
 assert.throws(()=>replay(db))
})
test('Zmiana kwoty po zatwierdzeniu',()=>{
 const db=generate()
 db.pending=[{to:'Ola',amount:2}]
 commit(db).transfers[0].amount=5
 assert.throws(()=>replay(db))
})
test('Kworum ważone, duplikaty i fałszywy podpis',()=>{
 const db=generate(), b=commit(db), [a,c,d]=b.votes
 b.votes=[a,c];replay(db)
 b.votes=[a,d];assert.throws(()=>replay(db))
 b.votes=[a,a];assert.throws(()=>replay(db))
 b.votes=[a,{...c,sig:a.sig}];assert.throws(()=>replay(db))
})
test('Identyfikatory kont',()=>{
 for(const to of ['','<script>','x y',null])assert.throws(()=>apply(replay(generate()).state,{to,amount:1}))
})
