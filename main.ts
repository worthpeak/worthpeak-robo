import {collect} from './collector.ts'
import {isEdition,type Edition} from './edition.ts'
import seed from './seed.json' with {type:'json'}
const kv=await Deno.openKv()
async function ciclo(){
 const salvo=(await kv.get<Edition>(['edicao'])).value
 const atual=salvo&&isEdition(salvo)?salvo:(seed as Edition)
 const r=await collect(atual,Date.now(),undefined,Deno.env.get('WORTHPEAK_BRAPI_TOKEN')||'')
 if(r.updated)await kv.set(['edicao'],r.value)
 return r
}
Deno.cron('worthpeak-robo','*/5 * * * *',async()=>{await ciclo()})
Deno.serve(async req=>{
 const headers={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=45, s-maxage=60','X-Content-Type-Options':'nosniff'}
 if(new URL(req.url).pathname==='/rodar'&&req.headers.get('x-robo')===Deno.env.get('ROBO_SECRET')){const r=await ciclo();return new Response(JSON.stringify({ok:r.updated,errors:r.errors}),{headers})}
 const salvo=(await kv.get<Edition>(['edicao'])).value
 if(!salvo||!isEdition(salvo))return new Response(JSON.stringify({status:'aguardando'}),{status:503,headers})
 return new Response(JSON.stringify(salvo),{headers})
})
