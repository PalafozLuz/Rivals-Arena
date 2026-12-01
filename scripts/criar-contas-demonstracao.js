// Cria somente contas fictícias. Senhas aleatórias não são exibidas nem gravadas.
// Uso: node scripts/criar-contas-demonstracao.js --confirmar
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
async function main(){
  if(!process.argv.includes('--confirmar'))throw Error('Para criar as contas de demonstração, use --confirmar.');
  const context={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../supabase-config.js'),'utf8'),context);
  const config=context.window.RIVALS_SUPABASE_CONFIG,headers={apikey:config.anonKey,'Content-Type':'application/json'};
  const settingsResponse=await fetch(config.url+'/auth/v1/settings',{headers});
  const settings=await settingsResponse.json();
  if(!settingsResponse.ok||settings.mailer_autoconfirm!==true)throw Error('A confirmação automática precisa estar habilitada para não enviar e-mails.');
  const senai=process.argv.includes('--senai');
  const extras=process.argv.includes('--elencos');
  const extraNames={rafa:'Rafa',bruno:'Bruno',ana:'Ana',vini:'Vini',bia:'Bia',gui:'Gui',duda:'Duda',enzo:'Enzo',nina:'Nina',caio:'Caio'};
  const displayNames=extras?extraNames:senai?{edivaldo:'Edivaldo',kaka:'Kaka',pg:'PG'}:{luna:'Felipe',nox:'Angelo',maya:'Isaque',leo:'Murilo',iris:'Eric',kai:'Lorena',jade:'Lara',theo:'Thalles',organizador:'Lucas'};
  const usernames=extras?Object.fromEntries(Object.keys(extraNames).map(name=>[name,name+'_arena'])):senai?{edivaldo:'edivaldo',kaka:'kaka',pg:'pg_senai'}:{luna:'lipaoBr',nox:'angelo_cheese',maya:'isaquegnking',leo:'murilogameplays',iris:'emolgaex19',kai:'veelamour',jade:'fidalgo_lara',theo:'tperdeprojon',organizador:'mrliodas'};
  for(const name of Object.keys(displayNames)){
    const username=usernames[name];
    const existing=await fetch(config.url+'/rest/v1/jogadores?'+new URLSearchParams({select:'id_jogador',username:'ilike.'+username.replace(/_/g,'\\_')}),{headers});
    const profiles=await existing.json();if(!existing.ok)throw Error('Não foi possível conferir as contas existentes.');
    if(profiles.length){console.log(username+': já existe');continue;}
    const response=await fetch(config.url+'/auth/v1/signup',{method:'POST',headers,body:JSON.stringify({
      email:`demo.ra.${name}.xxtbvkcnvrjwzhhsuyok@example.com`,password:crypto.randomBytes(32).toString('base64url'),
      data:{nome:displayNames[name],username}
    })});
    const result=await response.json();
    if(!response.ok||!result.user?.id)throw Error(`Falha ao criar ${username}: ${result.error_code||result.code||response.status}`);
    // Invalida a sessão temporária criada pelo cadastro.
    if(result.access_token){
      const logout=await fetch(config.url+'/auth/v1/logout',{method:'POST',headers:{...headers,Authorization:'Bearer '+result.access_token}});
      if(!logout.ok)throw Error('Conta criada, mas não foi possível encerrar sua sessão: '+username);
    }
    console.log(username+': criada');
  }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
