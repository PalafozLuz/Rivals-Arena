const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
const express=require('express');
const {createApi}=require('./api');
const migration='supabase/migrations/20261202000303_administracao_geral.sql';
test('admin: papel privado, RLS entre usuários, moderação e resultados preservados',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
   CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb DEFAULT '{}');
   CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
   GRANT USAGE ON SCHEMA auth,public TO authenticated,anon;`);
  for(const file of ['schema.sql','migrations/001_integridade_competitiva.sql','migrations/002_ciclo_competitivo.sql','migrations/003_membros_times.sql','migrations/004_edicao_campeonatos.sql','supabase/migrations/20261117215510_comunidades_integradas.sql',migration])await db.exec(fs.readFileSync(file,'utf8'));
  const admin='00000000-0000-0000-0000-000000000001',other='00000000-0000-0000-0000-000000000002';
  await db.query('INSERT INTO auth.users(id) VALUES($1),($2)',[admin,other]);
  await db.query('INSERT INTO arena_privado.administradores(id_jogador) VALUES($1)',[admin]);
  await db.query("INSERT INTO public.campeonatos(nome,jogo,max_times,data_inicio,data_fim,id_criador,status) VALUES('Copa antiga','Valorant',4,'2099-01-01','2099-01-02',$1,'encerrado')",[other]);
  await db.query("INSERT INTO public.comunidades(nome,slug,id_criador) VALUES('Comunidade','comunidade',$1)",[other]);
  await db.query("INSERT INTO public.publicacoes(id_comunidade,id_autor,conteudo) VALUES(1,$1,'Conteúdo')",[other]);
  const login=async id=>{await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('SET ROLE authenticated');};
  await login(other);
  assert.equal((await db.query('SELECT public.usuario_administrador() AS admin')).rows[0].admin,false);
  await assert.rejects(db.query('INSERT INTO arena_privado.administradores VALUES($1)',[other]),e=>e.code==='42501');
  assert.equal((await db.query("UPDATE public.jogadores SET nome='Invadido' WHERE id_jogador=$1 RETURNING id_jogador",[admin])).rows.length,0);
  await assert.rejects(db.exec("UPDATE public.campeonatos SET nome='Sem permissão' WHERE id_campeonato=1"));
  await assert.rejects(db.query('UPDATE public.campeonatos SET id_criador=$1 WHERE id_campeonato=1',[admin]));
  await login(admin);
  assert.equal((await db.query('SELECT public.usuario_administrador() AS admin')).rows[0].admin,true);
  assert.equal((await db.query("UPDATE public.jogadores SET nome='Novo nome' WHERE id_jogador=$1 RETURNING nome",[other])).rows[0].nome,'Novo nome');
  await assert.rejects(db.exec('UPDATE public.jogadores SET pontuacao_ranking=999'),e=>e.code==='42501');
  await db.query("UPDATE public.campeonatos SET nome='Copa Rivals',id_criador=$1 WHERE id_campeonato=1",[admin]);
  await assert.rejects(db.exec("UPDATE public.campeonatos SET jogo='Fortnite' WHERE id_campeonato=1"));
  await assert.rejects(db.exec("UPDATE public.campeonatos SET status='aberto' WHERE id_campeonato=1"));
  assert.equal((await db.query("UPDATE public.comunidades SET nome='Comunidade moderada' WHERE id_comunidade=1 RETURNING nome")).rows.length,1);
  assert.equal((await db.query('DELETE FROM public.publicacoes WHERE id_publicacao=1 RETURNING id_publicacao')).rows.length,1);
  await db.exec('RESET ROLE; SET ROLE anon');
  await assert.rejects(db.exec('SELECT public.usuario_administrador()'),e=>e.code==='42501');
 }finally{await db.close();}
});
test('admin: API exige papel verificado e não aceita falsificação ou pontos manuais',async()=>{
 let allowed=false,down=false;const writes=[];
 const app=express();app.use(express.json());app.use('/api',createApi({configProvider:()=>({url:'https://example.test',key:'test'}),fetchImpl:async(url,options)=>{
  if(url.endsWith('/auth/v1/user'))return Response.json({id:'00000000-0000-0000-0000-000000000001'});
  if(url.endsWith('/rpc/usuario_administrador'))return down?Response.json({}, {status:503}):Response.json(allowed);
  writes.push({url,options});return Response.json([{nome:'Novo nome'}]);
 }}));
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{
  const base='http://127.0.0.1:'+server.address().port+'/api',headers={Authorization:'Bearer test','Content-Type':'application/json'};
  const edit=(body,path='/admin/jogadores/00000000-0000-0000-0000-000000000002')=>fetch(base+path,{method:'PATCH',headers,body:JSON.stringify(body)});
  assert.equal((await fetch(base+'/admin/jogadores')).status,401);
  assert.equal((await edit({nome:'Outro',adminAuthorized:true})).status,403);
  assert.equal(writes.length,0);
  allowed=true;
  assert.equal((await edit({nome:'Novo nome'})).status,200);
  assert.equal(writes[0].options.headers.Authorization,'Bearer test');
  assert.equal((await edit({pontuacao_ranking:100})).status,400);
  assert.equal((await edit({nome:'Outro'},'/jogadores/00000000-0000-0000-0000-000000000002')).status,403);
  assert.equal((await fetch(base+'/admin/partidas',{headers})).status,404);
  assert.equal((await fetch(base+'/admin/jogadores/1',{method:'DELETE',headers})).status,405);
  down=true;assert.equal((await edit({nome:'Novo nome'})).status,502);
  assert.equal(writes.length,1);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
