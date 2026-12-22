import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,stability,fxDefault,effectConfig,tile} from '../src/analysis99.ts'
test("calculator checks syntax and honors precedence",()=>{
 assert.equal(calculate("3 * (12 + 4) / 2"),24)
 assert.equal(calculate("2,5+2*-4"),-5.5)
 for(const raw of ["1/0","1+NaN","x=5","1+(3","**5","3+2;3","2()","12..4+1"])assert.equal(calculate(raw),undefined)
})
test("stability handles missing samples and compares lows",()=>{
 assert.equal(stability({avg:100,low:80,rare:40}),70)
 assert.equal(stability({avg:10,low:11}),100)
 assert.equal(stability({avg:0,low:10}),null)
 assert.equal(stability({avg:100,low:null}),null)
})
test("wallpaper settings discard unknown fields and bound effects",()=>{
 assert.deepEqual(effectConfig({...fxDefault,url:"unknown"}),fxDefault)
 for(const change of [{speed:10},{depth:-1},{color:"red"},{light:NaN},{effect:"Unknown"},{text:"a".repeat(81)}])assert.throws(()=>effectConfig({...fxDefault,...change}))
})
test("widget imports only accept known metrics and data",()=>{
 const data={title:"Memory",text:"",color:"#11ccef",metric:"RAM"}
 assert.deepEqual(tile({...data,command:"run"}),data)
 assert.throws(()=>tile({...data,metric:"unknown"}))
 assert.throws(()=>tile({...data,color:"url(file)"}))
})
