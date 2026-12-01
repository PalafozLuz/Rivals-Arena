const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
test('demonstração respeita permissões, gera resultados e pontos e não duplica conteúdo',async()=>{
  const db=new PGlite();
  try{
    await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;
      CREATE TABLE auth.users(id UUID PRIMARY KEY,raw_user_meta_data JSONB DEFAULT '{}');
      CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE SQL AS 'SELECT nullif(current_setting(''request.jwt.claim.sub'',true),'''')::UUID';
      GRANT USAGE ON SCHEMA auth,public TO authenticated,anon;`);
    for(const source of ['schema.sql','migrations/001_integridade_competitiva.sql','migrations/002_ciclo_competitivo.sql','migrations/003_membros_times.sql','migrations/004_edicao_campeonatos.sql','supabase/migrations/20261117215510_comunidades_integradas.sql','supabase/migrations/20261120220301_username_unico_sem_renomear.sql','supabase/migrations/20261121003401_perfil_banner.sql'])await db.exec(fs.readFileSync(source,'utf8'));
    const names=['luna','nox','maya','leo','iris','kai','jade','theo','organizador'];
    const usernames=['lipaoBr','angelo_cheese','isaquegnking','murilogameplays','emolgaex19','veelamour','fidalgo_lara','tperdeprojon','mrliodas'];
    const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
    for(const [index,name] of names.entries())await db.query('INSERT INTO auth.users(id,raw_user_meta_data) VALUES($1,$2)',[id(index+1),JSON.stringify({nome:name,username:usernames[index]})]);
    await db.query('INSERT INTO auth.users(id,raw_user_meta_data) VALUES($1,$2)',[id(10),JSON.stringify({nome:'Conta existente',username:'conta_existente'})]);
    for(const slug of ['valorant','league-of-legends','fortnite'])await db.query('INSERT INTO public.comunidades(nome,slug,id_criador) VALUES($1,$1,$2)',[slug,id(10)]);
    const seed=fs.readFileSync('scripts/conteudo-demonstracao.sql','utf8');await db.exec(seed);
    const snapshot=async()=>{
      const result={};for(const table of ['jogadores','times','contratos','campeonatos','inscricoes','partidas','historico_ranking','publicacoes'])result[table]=(await db.query('SELECT count(*)::int AS n FROM public.'+table)).rows[0].n;
      return result;
    };
    const before=await snapshot();assert.equal(before.times,4);assert.equal(before.partidas,9);assert.equal(before.publicacoes,9);assert.equal(before.contratos,8);
    assert.deepEqual((await db.query('SELECT status FROM public.campeonatos ORDER BY id_campeonato')).rows.map(row=>row.status),['encerrado','em_andamento','aberto']);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.partidas WHERE resultado_processado')).rows[0].n,5);
    assert.equal((await db.query('SELECT sum(pontuacao_ranking)::int AS n FROM public.jogadores')).rows[0].n,112);
    assert.equal((await db.query('SELECT sum(pontos)::int AS n FROM public.classificacao_campeonatos')).rows[0].n,13);
    assert.equal((await db.query('SELECT pontuacao_ranking FROM public.jogadores WHERE username=$1',['conta_existente'])).rows[0].pontuacao_ranking,0);
    await db.exec(seed);assert.deepEqual(await snapshot(),before);
    for(const [index,username] of ['joice','edivaldo','kaka','pg_senai'].entries())await db.query('INSERT INTO auth.users(id,raw_user_meta_data) VALUES($1,$2)',[id(index+11),JSON.stringify({nome:username,username})]);
    const senai=fs.readFileSync('scripts/criar-lendas-senai.sql','utf8');await db.exec(senai);await db.exec(senai);
    const members=(await db.query("SELECT j.username FROM public.contratos c JOIN public.times t USING(id_time) JOIN public.jogadores j USING(id_jogador) WHERE t.nome='Lendas do SENAI' AND c.status='ativo' ORDER BY j.username")).rows.map(r=>r.username);
    assert.deepEqual(members,['edivaldo','joice','kaka','pg_senai']);
    const additional=['palafozluz','cardoso','rafa_arena','bruno_arena','ana_arena','vini_arena','bia_arena','gui_arena','duda_arena','enzo_arena','nina_arena','caio_arena'];
    for(const [index,username] of additional.entries())await db.query('INSERT INTO auth.users(id,raw_user_meta_data) VALUES($1,$2)',[id(index+15),JSON.stringify({nome:username,username})]);
    const rosters=fs.readFileSync('scripts/ajustar-elencos-demonstracao.sql','utf8');await db.exec(rosters);
    const loud=(await db.query("SELECT j.username FROM public.contratos c JOIN public.times t USING(id_time) JOIN public.jogadores j USING(id_jogador) WHERE t.nome='Loud' AND c.status='ativo' ORDER BY j.username")).rows.map(row=>row.username);
    assert.deepEqual(loud,['cardoso','emolgaex19','lipaobr','murilogameplays','palafozluz']);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM public.contratos c JOIN public.times t USING(id_time) WHERE t.nome IN ('Loud','Furia','Mines','Sentinels') AND c.status='ativo'")).rows[0].n,20);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM public.inscricoes i JOIN public.campeonatos c USING(id_campeonato) WHERE c.nome='Demo Arena - Copa Fortnite' AND i.status IN ('pendente','aprovada')")).rows[0].n,0);
    assert.equal((await db.query("SELECT pontuacao_ranking FROM public.jogadores WHERE username='palafozluz'")).rows[0].pontuacao_ranking,0);
    const after=await snapshot();await db.exec(rosters);assert.deepEqual(await snapshot(),after);
  }finally{await db.close();}
});
