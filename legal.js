/* Preenche os campos [entre colchetes] dos documentos legais com os dados da plataforma (Configurações → Dados da consultoria),
   quando o documento é aberto de dentro do sistema pelo dono da plataforma. Sem os dados, o texto fica como está. */
(function(){
 var q=new URLSearchParams(location.search),k='sst.legal',d=null;
 try{if(q.get('op')){d={op:q.get('op'),cnpj:q.get('cnpj')||'',email:q.get('email')||'',resp:q.get('resp')||'',tel:q.get('tel')||''};sessionStorage.setItem(k,JSON.stringify(d))}else{d=JSON.parse(sessionStorage.getItem(k)||'null')}}catch(e){}
 if(!d||!d.op)return;
 var nomeCnpj=d.op+(d.cnpj?', CNPJ '+d.cnpj:''),contato=(d.resp?d.resp+' — ':'')+(d.email||d.tel||'');
 var regras=[
  [/\[razão social \/ nome, CNPJ ou CPF, endereço, e-mail de contato\]/gi,nomeCnpj+(d.email?', '+d.email:'')],
  [/\[nome e e-mail de contato\]/gi,contato||'[nome e e-mail de contato]'],
  [/\[(?:razão social \/ nome|razão social|nome) de quem presta o serviço(?: de tecnologia)?\]/gi,d.op],
  [/\[razão social \/ nome de quem presta o serviço de tecnologia\]/gi,d.op],
  [/\[nome da empresa prestadora\]/gi,d.op]
 ];
 function troca(no){
  var t=no.nodeValue,n=t;regras.forEach(function(r){n=n.replace(r[0],r[1])});if(n!==t)no.nodeValue=n;
 }
 function varre(){
  var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:function(n){return n.parentNode.closest&&n.parentNode.closest('.note')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}}),l=[],x;
  while((x=w.nextNode()))l.push(x);l.forEach(troca);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',varre);else varre();
})();
