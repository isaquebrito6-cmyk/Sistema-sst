/* Worker do Sistema SST: serve os arquivos de /public e atende só a rota /api/investigar (IA opcional). */
import {onRequestPost} from './investigar.js';
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname==='/api/investigar'){
   if(request.method==='POST')return onRequestPost({request,env});
   return new Response(JSON.stringify({erro:'metodo'}),{status:405,headers:{'content-type':'application/json'}});
  }
  return env.ASSETS.fetch(request);
 }
};
