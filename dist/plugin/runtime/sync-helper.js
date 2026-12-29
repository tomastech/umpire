// @bun
import{De}from"./sync-s3nqzq6b.js";import{ve}from"./sync-7kmef4mg.js";import{randomUUID as d}from"crypto";import{createInterface as c}from"readline";var[p,m,f]=process.argv.slice(2),r=new Map;De(p);var i=await ve(m,Number(f),async(e)=>{if(Buffer.byteLength(e)>8192||r.size>=4)throw Error("Busy");let t=d();return new Promise((s,o)=>{let n=setTimeout(()=>{r.delete(t),o(Error("Timed out"))},1e4);r.set(t,(a)=>{clearTimeout(n),r.delete(t),s(a)}),process.stdout.write(JSON.stringify({id:t,raw:e})+`
`)})});process.stdout.write(JSON.stringify({address:i.address})+`
`);var l=c({input:process.stdin});try{for await(let e of l){let{id:t,result:s}=JSON.parse(e);r.get(t)?.(s)}}finally{await i.stop()}
