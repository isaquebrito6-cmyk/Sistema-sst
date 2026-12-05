/* Cloudflare Pages Function: POST /api/investigar
   Recebe o relato de um acidente e devolve um RASCUNHO de análise (árvore de causas, 5 porquês, Ishikawa).
   Exige login do Firebase (token verificado aqui) e a variável secreta ANTHROPIC_API_KEY. */
const PROJETO='sst-gestao-cl';
const JWKS='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const MODELO='claude-sonnet-5-5';
const MAX_TXT=24000;
const FATORES=['Procedimento inexistente, incompleto ou não seguido','Treinamento ou capacitação insuficiente','Planejamento ou supervisão da tarefa falhos','Manutenção ou inspeção deficiente','Máquina, equipamento ou projeto inadequado','Proteção coletiva ausente ou ineficaz','EPI inadequado, ausente ou sem orientação de uso','Ambiente de trabalho (piso, iluminação, ruído, clima, espaço)','Organização do trabalho (ritmo, pressa, jornada, fadiga)','Comunicação ou informação falha','Mudança no processo sem análise de risco','Risco não identificado no PGR'];
const json=(o,s)=>new Response(JSON.stringify(o),{status:s||200,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const b64=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const dec=s=>JSON.parse(new TextDecoder().decode(b64(s)));
async function verificaToken(tk){
 const p=String(tk||'').split('.');if(p.length!==3)return null;
 let h,c;try{h=dec(p[0]);c=dec(p[1])}catch(e){return null}
 if(h.alg!=='RS256'||!h.kid)return null;
 const now=Math.floor(Date.now()/1000);
 if(c.aud!==PROJETO||c.iss!=='https://securetoken.google.com/'+PROJETO||!c.sub||c.exp<now||c.iat>now+300)return null;
 const r=await fetch(JWKS,{cf:{cacheTtl:3600,cacheEverything:true}});if(!r.ok)return null;
 const jw=((await r.json()).keys||[]).find(k=>k.kid===h.kid);if(!jw)return null;
 const key=await crypto.subtle.importKey('jwk',jw,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 const ok=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64(p[2]),new TextEncoder().encode(p[0]+'.'+p[1]));
 return ok?c:null;
}
const t=(v,n)=>String(v==null?'':v).slice(0,n||4000);
function monta(d){
 const L=[];
 const add=(k,v)=>{if(String(v||'').trim())L.push(k+': '+t(v))};
 add('Tipo de evento',d.tipo);add('Gravidade',d.gravidade);add('Lesão',d.lesao);add('Agente causador',d.agente);add('Local',d.local);
 add('Função do trabalhador',d.funcao);add('O que o trabalhador fazia',d.atividade);add('Como o trabalho é normalmente feito',d.normal);add('Relato',d.relato);
 (d.tempo||[]).slice(0,40).forEach(x=>add('Linha do tempo ['+t(x.evid,20)+'] '+t(x.hora,10),x.fato));
 (d.depos||[]).slice(0,15).forEach(x=>add('Depoimento de '+t(x.nome,80)+' ('+t(x.papel,60)+', '+t(x.evid,20)+')',x.texto));
 (d.barreiras||[]).slice(0,20).forEach(x=>add('Barreira',t(x.b,200)+' | existia: '+t(x.existia,5)+' | funcionou: '+t(x.funcionou,5)+' | '+t(x.obs,300)));
 return L.join('\n').slice(0,MAX_TXT);
}
const SISTEMA=`Você é um técnico de segurança do trabalho experiente que ajuda a investigar acidentes conforme a NR-1 (item 1.5.5.5) e o guia de análise de acidentes do Ministério do Trabalho. Com base SOMENTE nos fatos informados, proponha um rascunho de análise para o investigador revisar.
Regras: não invente fatos, nomes, datas nem medições; quando faltar informação, aponte a hipótese como hipótese e liste o que precisa ser verificado. Descreva condições, falhas de gestão, procedimento, projeto, treinamento e organização do trabalho; nunca culpe pessoas ("descuido", "imprudência" não são causas). Escreva em português do Brasil, frases curtas e objetivas.
Responda APENAS com um objeto JSON válido, sem texto antes ou depois, com este formato:
{"arvore":{"txt":"evento final (a lesão ou o dano)","nat":"var","filhos":[{"txt":"fato necessário para o de cima acontecer","nat":"var|hab","raiz":false,"filhos":[]}]},
"pqProblema":"","porques":["...","...","...","...","..."],"pqRaiz":"",
"m6":{"metodo":"uma causa por linha","maquina":"","material":"","mao":"","meio":"","medicao":""},
"pqProblema2":"","porques2":["","","","",""],"fatores":["somente itens desta lista, copiados exatamente"],"causasImed":"","causaRaiz":"","conclusao":"","recomend":"","titulo":"","potencial":"","licao":"","eficacia":"","verificar":["o que ainda precisa ser confirmado ou coletado"],
"plano":[{"acao":"ação concreta e verificável","tipo":"Imediata (contenção)|Proibição|Engenharia|Obrigação|Gestão|Treinamento|Corretiva|Preventiva","resp":"função responsável (ex.: Gestor da área, SESMT), nunca nome de pessoa","dias":30}]}
Árvore de causas: parta do evento final e, para cada fato, pergunte "o que foi necessário para isto acontecer?". Cada nó filho é um antecedente. Use nat "var" para variação (algo fora do habitual naquele dia) e "hab" para situação habitual (já fazia parte do trabalho). Marque raiz:true nos nós em que a investigação chega a uma causa organizacional. Use no máximo 4 níveis e 12 nós. Estudo de caso profissional: "titulo" é uma linha curta e objetiva do caso; "potencial" diz o que poderia ter acontecido com pior desfecho (consequência máxima razoável) em 1 a 2 frases; "conclusao" resume em 3 a 5 frases o que aconteceu, por que aconteceu e qual a causa raiz; "recomend" traz as principais recomendações; "licao" é uma frase curta e memorável; "eficacia" diz como e quando conferir se as ações funcionaram (ex.: 30 e 90 dias). "plano" traz de 4 a 8 ações, misturando contenção imediata, medidas de engenharia ou eliminação do risco, mudança de procedimento e treinamento, priorizando as de maior eficácia (eliminar e proteger antes de treinar); "dias" é o prazo em dias a partir de hoje. Se houver duas linhas de causa independentes, use "pqProblema2" e "porques2" para a segunda cadeia; caso contrário deixe vazios. 5 Porquês: é UMA cadeia ligada ao relato. "pqProblema" é o que aconteceu (a lesão ou o dano). "porques[0]" responde "por que isso aconteceu?" com um fato do relato; cada item seguinte responde "por que" do item anterior, descendo do ato ou condição imediata até a causa de gestão (procedimento, projeto, treinamento, supervisão). Cada item começa com "Porque", usa só fatos do relato (ou hipótese declarada como tal) e não repete o item anterior. Se o relato não sustenta 5 níveis, devolva menos e deixe o resto "". Fatores permitidos: ${JSON.stringify(FATORES)}.`;
const SISTEMA_EXTRAI=`Você lê o texto de um relato de acidente ou evento de trabalho (laudo, e-mail, mensagem) e organiza as informações em campos. Use SOMENTE o que está no texto: não invente fatos, nomes, datas, horas nem números; deixe "" (ou [] ) o que não aparecer. Não faça análise de causas. Escreva em português do Brasil, preservando o sentido do texto original.
Responda APENAS com um objeto JSON válido, sem texto antes ou depois, neste formato:
{"data":"AAAA-MM-DD","hora":"HH:MM","local":"","nome":"nome do acidentado","funcao":"","tipo":"Acidente típico|Acidente de trajeto|Doença relacionada ao trabalho|Quase acidente / evento perigoso (sem lesão)","gravidade":"Sem lesão|Leve (sem afastamento)|Com afastamento|Grave|Fatal","lesao":"parte do corpo e natureza","agente":"máquina, ferramenta, substância ou superfície","dias":"","atividade":"o que o trabalhador fazia","normal":"como o trabalho é normalmente feito, se informado","relato":"resumo fiel do que aconteceu, em ordem","tempo":[{"hora":"HH:MM","fato":""}],"depos":[{"nome":"","papel":"","texto":""}],"conclusao":"","causasImed":"","causaRaiz":""}
Use "tipo" e "gravidade" apenas com exatamente um dos valores listados, ou "" se o texto não permitir saber.`;
export async function onRequestPost({request,env}){
 if(!env.ANTHROPIC_API_KEY)return json({erro:'nao_configurado',msg:'O recurso de IA ainda não foi ativado (falta a chave ANTHROPIC_API_KEY no Cloudflare).'},503);
 const auth=request.headers.get('authorization')||'';
 const user=await verificaToken(auth.replace(/^Bearer\s+/i,'')).catch(()=>null);
 if(!user)return json({erro:'nao_autorizado',msg:'Faça login novamente.'},401);
 let d;try{d=await request.json()}catch(e){return json({erro:'invalido',msg:'Pedido inválido.'},400)}
 if(d&&d.modo==='extrair'){
  const tx=t(d.texto,MAX_TXT);
  if(tx.replace(/\s/g,'').length<30)return json({erro:'curto',msg:'Cole o texto do relato antes.'},400);
  let r2;try{r2=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:MODELO,max_tokens:4000,system:SISTEMA_EXTRAI,messages:[{role:'user',content:'Texto do relato:\n\n'+tx}]})})}catch(e){return json({erro:'rede',msg:'Não consegui falar com o serviço de IA. Tente de novo.'},502)}
  if(!r2.ok)return json({erro:'ia',msg:'O serviço de IA recusou o pedido ('+r2.status+'). Verifique a chave e o saldo da conta.'},502);
  const j2=await r2.json(),o2=(j2.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('');
  let dados;try{dados=JSON.parse(o2.slice(o2.indexOf('{'),o2.lastIndexOf('}')+1))}catch(e){return json({erro:'formato',msg:'A IA devolveu uma resposta fora do formato. Tente de novo.'},502)}
  return json({ok:true,dados});
 }
 const texto=monta(d||{});
 if(texto.replace(/\s/g,'').length<60)return json({erro:'curto',msg:'Escreva o relato do acidente antes de pedir a sugestão.'},400);
 let r;
 try{
  r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},
   body:JSON.stringify({model:MODELO,max_tokens:6000,system:SISTEMA,messages:[{role:'user',content:'Fatos da investigação:\n\n'+texto}]})});
 }catch(e){return json({erro:'rede',msg:'Não consegui falar com o serviço de IA. Tente de novo.'},502)}
 if(!r.ok)return json({erro:'ia',msg:'O serviço de IA recusou o pedido ('+r.status+'). Verifique a chave e o saldo da conta.'},502);
 const j=await r.json();
 const out=(j.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('');
 let o;try{o=JSON.parse(out.slice(out.indexOf('{'),out.lastIndexOf('}')+1))}catch(e){return json({erro:'formato',msg:'A IA devolveu uma resposta fora do formato. Tente de novo.'},502)}
 return json({ok:true,analise:o});
}
export const onRequest=()=>json({erro:'metodo'},405);
