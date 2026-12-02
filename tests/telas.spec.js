const { test, expect } = require('@playwright/test');
const user = { id: '00000000-0000-0000-0000-000000000001', email: 'qa@example.test' };
test('menu da apresentação tem dimensões e alinhamento das páginas internas',async({page})=>{
 await setup(page);
 for(const width of [360,768,1882]){
  await page.setViewportSize({width,height:950});
  const snapshots=[];
  for(const path of ['times.html','apresentacao.html']){
   await page.goto('/'+path);await page.getByRole('button',{name:'Abrir menu',exact:true}).click();
   snapshots.push(await page.locator('.mobile-menu').evaluate(menu=>{
    const box=menu.getBoundingClientRect(),style=getComputedStyle(menu),link=menu.querySelector('a'),ls=getComputedStyle(link);
    return {width:box.width,right:innerWidth-box.right,bg:style.backgroundColor,padding:style.padding,radius:style.borderRadius,linkHeight:link.getBoundingClientRect().height,font:ls.fontSize};
   }));
  }
  expect(snapshots[1]).toEqual(snapshots[0]);
 }
});
test('menu mantém ordem comum e destaca somente a página aberta',async({page})=>{
 await setup(page);
 const order=['homepage.html','perfil.html','comunidade.html','campeonatos.html','partidas.html','jogo.html','ranking.html','jogadores.html','apresentacao.html','times.html'];
 for(const path of order){
  await page.goto('/'+path);
  const links=page.locator('.mobile-menu a');
  await expect(links).toHaveCount(order.length);
  expect(await links.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href')))).toEqual(order);
  await expect(page.locator('.mobile-menu [aria-current="page"]')).toHaveCount(1);
  await expect(page.locator('.mobile-menu [aria-current="page"]')).toHaveAttribute('href',path);
 }
});
test('perfil permite convidar jogador sem time, evita repetição e mantém layout móvel',async({page})=>{
 await setup(page);
 const id='00000000-0000-0000-0000-000000000002';let pending=false,active=false,fail=false;
 await page.route('**/api/jogadores/'+id,route=>route.fulfill({json:{data:{nome:'Felipe',username:'lipaobr'}}}));
 await page.route('**/api/jogadores/'+id+'/convite',route=>route.fulfill({json:{data:{times:active?[]:[{id_time:18,nome:'Loud',pendente:pending}]}}}));
 await page.route('**/api/times/18/membros',route=>{
  expect(route.request().postDataJSON()).toEqual({acao:'convidar',username:'lipaobr'});
  if(fail)return route.fulfill({status:400,json:{error:'Jogador já participa de um time'}});
  pending=true;return route.fulfill({json:{data:{sucesso:true}}});
 });
 await page.goto('/jogador.html?jogador='+id);
 const button=page.getByRole('button',{name:'Convidar para o time',exact:true});
 await expect(button).toBeVisible();await page.setViewportSize({width:360,height:800});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 fail=true;await button.click();await expect(page.locator('[data-auth-message]')).toContainText('Jogador já participa');await expect(button).toBeEnabled();
 fail=false;await button.click();await expect(page.getByRole('button',{name:'Convite enviado',exact:true})).toBeDisabled();
 await page.reload();await expect(page.getByRole('button',{name:'Convite enviado',exact:true})).toBeDisabled();
 active=true;await page.reload();await expect(page.locator('[data-profile-name]')).toHaveText('Felipe');await expect(page.locator('[data-profile-invites]')).toBeHidden();
});
// Sessão/API simuladas para verificar a interface sem usar senhas reais.
// As permissões e transações reais são verificadas separadamente no banco.
async function setup(page, loggedIn = true) {
  await page.addInitScript(({ user, loggedIn }) => {
    if (!sessionStorage.getItem('qa-initialized')) {
      sessionStorage.setItem('qa-initialized','1');
      if (loggedIn) localStorage.setItem('qa-session',JSON.stringify(user));
    }
  }, { user, loggedIn });
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url.includes('@supabase/supabase-js')) return route.fulfill({ contentType: 'text/javascript', body: `
      window.supabase = { createClient: () => ({ auth: {
        getSession: async () => ({data:{session:localStorage.getItem('qa-session') ? {user:JSON.parse(localStorage.getItem('qa-session')),access_token:'qa-test'} : null}}),
        getUser: async () => ({data:{user:JSON.parse(localStorage.getItem('qa-session')||'null')}}),
        signOut: async () => {localStorage.removeItem('qa-session');return {error:null}},
        signInWithPassword: async ({email,password}) => {if(email!=='qa@example.test'||password!=='TesteSenha#123')return {error:{message:'Credenciais inválidas'}};localStorage.setItem('qa-session',JSON.stringify(${JSON.stringify(user)}));return {error:null}},
        signUp: async () => ({error:null}),
        resetPasswordForEmail: async (email,options) => {sessionStorage.setItem('qa-recovery-count',String(Number(sessionStorage.getItem('qa-recovery-count')||0)+1));window.qaRecovery={email,...options};return {error:null}},
        updateUser: async body => {window.qaPasswordUpdated=Boolean(body.password);return {error:null}},
        onAuthStateChange: callback => {(window.qaAuthListeners ||= []).push(callback);return {data:{subscription:{unsubscribe(){}}}}}
      }, rpc: async (name) => {if(name!=='username_disponivel')throw Error('RPC inesperada');return {data:true,error:null}}, from: () => {throw Error('A tela deve usar a API Express para dados.')} })};
    ` });
    if (!url.startsWith('http://127.0.0.1:3417/')) return route.abort();
    if(new URL(url).pathname.startsWith('/api/')) {
      const path=new URL(url).pathname;
      const data=path==='/api/inicio'?{comunidades:[],campeonatos:[],partidas:[],jogos:[]}:path==='/api/meu-historico'?{resultados:[],vinculos:[]}:path==='/api/meus-times'?{times:[],convites:[]}:path.startsWith('/api/jogadores/')?{nome:'Jogador QA',username:'jogadorqa'}:[];
      return route.fulfill({json:{data,hasMore:false}});
    }
    return route.continue();
  });
}
test('apresentação sem sessão mantém cadastro e login disponíveis', async ({page}) => {
  await setup(page,false);await page.goto('/apresentacao.html');
  await expect(page.getByRole('link',{name:'Entrar',exact:true})).toHaveCount(2);
  await expect(page.locator('[data-session-guest]').first()).toBeVisible();
  await expect(page.locator('[data-session-member]').first()).toBeHidden();
  await expect(page.getByRole('link',{name:'Conhecer os times'})).toHaveAttribute('href','login.html?redirect=times.html');
  await expect(page.getByRole('link',{name:'Experimente o jogo',exact:true})).toHaveAttribute('href','#experimente');
  await expect(page.locator('#experimente')).toHaveCount(1);
  for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:800});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test('apresentação reconhece sessão no topo, rodapé e cards e acompanha logout', async ({page}) => {
  await setup(page);await page.goto('/apresentacao.html');
  await expect(page.locator('[data-session-guest]').first()).toBeHidden();
  await expect(page.locator('[data-session-guest]').last()).toBeHidden();
  await expect(page.getByRole('link',{name:'Entrar',exact:true})).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Criar conta',exact:true})).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Meu perfil',exact:true})).toHaveAttribute('href','perfil.html');
  await expect(page.getByRole('link',{name:'Conhecer os times'})).toHaveAttribute('href','times.html');
  await expect(page.getByRole('link',{name:'Explorar campeonatos',exact:true})).toHaveAttribute('href','campeonatos.html');
  for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:800});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.evaluate(()=>window.qaAuthListeners.forEach(callback=>callback('SIGNED_OUT',null)));
  await expect(page.locator('[data-session-guest]').first()).toBeVisible();
  await expect(page.locator('[data-session-guest]').last()).toBeVisible();
  await expect(page.locator('[data-session-member]').first()).toBeHidden();
  await expect(page.getByRole('link',{name:'Conhecer os times'})).toHaveAttribute('href','login.html?redirect=times.html');
  await expect(page).toHaveURL(/apresentacao.html$/);
});

test('perfil de outro jogador exibe dados públicos sem ações da própria conta', async ({page}) => {
  await setup(page);
  const id='00000000-0000-0000-0000-000000000002';
  await page.route('**/api/jogadores/'+id,route=>route.fulfill({json:{data:{id_jogador:id,nome:'Outra pessoa',username:'outro_jogador',bio:'<b>Minha bio</b>',vitorias:4,pontuacao_ranking:42,avatar_url:'javascript:alert(1)',banner_url:''}}}));
  await page.goto('/jogador.html?jogador='+id);
  await expect(page.locator('[data-profile-name]')).toHaveText('Outra pessoa');
  await expect(page.locator('[data-profile-username]')).toHaveText('@outro_jogador');
  await expect(page.locator('[data-profile-bio]')).toHaveText('<b>Minha bio</b>');
  await expect(page.locator('[data-profile-bio] b')).toHaveCount(0);
  await expect(page.locator('[data-profile-wins]')).toHaveText('4');
  await expect(page.locator('[data-profile-ranking]')).toHaveText('42');
  await expect(page.locator('[data-profile-avatar]')).toHaveAttribute('src','imagens/avatar-padrao.svg');
  await expect(page.locator('[data-profile-form], [data-logout], [data-edit-profile], #history-results')).toHaveCount(0);
  await page.setViewportSize({width:360,height:800});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('perfil de jogador trata identificador inválido, jogador ausente e sessão obrigatória', async ({page}) => {
  await setup(page);
  await page.goto('/jogador.html?jogador=invalido');
  await expect(page.locator('[data-auth-message]')).toContainText('Selecione um jogador');
  const id='00000000-0000-0000-0000-000000000002';
  await page.route('**/api/jogadores/'+id,route=>route.fulfill({status:404,json:{error:'Jogador não encontrado.'}}));
  await page.goto('/jogador.html?jogador='+id);
  await expect(page.locator('[data-auth-message]')).toContainText('Jogador não encontrado.');
  await page.evaluate(()=>localStorage.removeItem('qa-session'));
  await page.goto('/jogador.html?jogador='+id);
  await expect(page).toHaveURL(/login.html\?redirect=jogador.html/);
});

test('busca de jogadores sugere nomes parciais, abre perfil pelo teclado e informa busca vazia e falha',async({page})=>{
 await setup(page);const id='00000000-0000-0000-0000-000000000002';let requests=0;
 await page.route('**/api/jogadores?*',route=>{
  requests++;const q=new URL(route.request().url()).searchParams.get('q');
  return q==='erro'?route.fulfill({status:500,json:{error:'Falha simulada'}}):route.fulfill({json:{data:q==='ninguem'?[]:[{id_jogador:id,nome:'Davi da Arena',username:'davijogador',avatar_url:''}]}});
 });
 await page.goto('/jogadores.html');const input=page.getByRole('combobox');
 await input.fill('d');await expect(page.getByRole('status')).toContainText('pelo menos 2');expect(requests).toBe(0);
 await input.fill('ninguem');await expect(page.getByRole('status')).toHaveText('Nenhum jogador encontrado.');
 await input.fill('erro');await expect(page.getByRole('status')).toContainText('Não foi possível buscar');
 await input.fill('da');await expect(page.getByRole('option')).toContainText('@davijogador');
 await page.setViewportSize({width:360,height:800});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await input.press('ArrowDown');await input.press('Enter');await expect(page).toHaveURL(new RegExp('jogador.html\\?jogador='+id));
});

test('convite seleciona sugestão por clique e envia o username exato',async({page})=>{
 await setup(page);const id='00000000-0000-0000-0000-000000000002';let sent;
 await page.route('**/api/meus-times',route=>route.fulfill({json:{data:{convites:[],times:[{id_time:7,nome:'Arena',id_capitao:user.id,bloqueado:false,membros:[{id_jogador:user.id,username:'jogadorqa',status:'ativo'}]}]}}}));
 await page.route('**/api/jogadores?*',route=>route.fulfill({json:{data:[{id_jogador:user.id,username:'jogadorqa'},{id_jogador:id,nome:'Outra pessoa',username:'outrojogador'}]}}));
 await page.route('**/api/times/7/membros',route=>{sent=route.request().postDataJSON();return route.fulfill({json:{data:[]}});});
 await page.goto('/times.html');const input=page.locator('input[name=username]');await input.fill('ou');
 await expect(page.getByRole('option')).toHaveCount(1);await page.getByRole('option').click();
 await expect(input).toHaveValue('outrojogador');await page.getByRole('button',{name:'Convidar',exact:true}).click();
 await expect(page.locator('#teams-message')).toHaveText('Alteração salva.');expect(sent).toEqual({acao:'convidar',username:'outrojogador'});
});

test('ranking alterna jogadores e times, pagina, abre perfil e atualiza pontuação',async({page})=>{
 await setup(page);let points=20;const queries=[];
 await page.route('**/api/ranking?*',route=>{
  const q=new URL(route.request().url()).searchParams;queries.push(q.toString());
  const data=q.get('tipo')==='times'?[{id_time:7,nome:'Equipe Arena',pontos:9,jogos:3,vitorias:3,derrotas:0}]:[{id_jogador:user.id,nome:'Jogador QA',username:'jogadorqa',pontuacao_ranking:points,vitorias:2,derrotas:0}];
  return route.fulfill({json:{data,hasMore:q.get('tipo')==='jogadores'&&q.get('page')==='1'}});
 });
 await page.goto('/ranking.html');await expect(page.locator('#ranking-list')).toContainText('20 pontos');
 await expect(page.getByRole('link',{name:'@jogadorqa'})).toHaveAttribute('href','jogador.html?jogador='+user.id);
 await page.getByRole('button',{name:'Próxima',exact:true}).click();await expect(page.locator('#ranking-page')).toHaveText('Página 2');
 points=30;await page.getByRole('button',{name:'Atualizar ranking'}).click();await expect(page.locator('#ranking-list')).toContainText('30 pontos');
 await page.getByRole('button',{name:'Times',exact:true}).click();await expect(page.locator('#ranking-page')).toHaveText('Página 1');
 await expect(page.locator('#ranking-list')).toContainText('Equipe Arena');await expect(page.locator('#ranking-list')).toContainText('9 pontos');
 await expect(page.locator('#ranking-rules')).toContainText('vitória +3');
 await page.setViewportSize({width:360,height:800});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(queries).toContain('tipo=times&page=1');
});

test('ranking informa lista vazia e permite recuperar falha de carregamento',async({page})=>{
 await setup(page);let fail=true;
 await page.route('**/api/ranking?*',route=>fail?route.fulfill({status:502,json:{error:'Não foi possível carregar o ranking.'}}):route.fulfill({json:{data:[],hasMore:false}}));
 await page.goto('/ranking.html');await expect(page.locator('#ranking-message')).toContainText('Não foi possível');
 fail=false;await page.getByRole('button',{name:'Atualizar ranking'}).click();await expect(page.locator('#ranking-message')).toHaveText('Nenhum resultado nesta página.');
 await expect(page.getByRole('button',{name:'Próxima',exact:true})).toBeDisabled();
});

test('jogo fica disponível sem login e carrega a versão web somente ao iniciar',async({page})=>{
 await setup(page,false);let loads=0;
 await page.route('https://itch.io/embed-upload/**',route=>{loads++;return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Jogo simulado</title><canvas></canvas>'});});
 await page.goto('/apresentacao.html');await page.getByRole('link',{name:'Jogar agora',exact:true}).click();
 await expect(page).toHaveURL(/jogo.html$/);await expect(page.getByRole('heading',{name:'Rival Arena King',exact:true})).toBeVisible();
 expect(loads).toBe(0);await expect(page.locator('#game-player iframe')).toHaveCount(0);
 await page.getByRole('button',{name:'Iniciar jogo',exact:true}).click();
 await expect(page.locator('#game-player iframe')).toHaveAttribute('src','https://itch.io/embed-upload/20999659?color=17111e');
 await expect(page.locator('#game-status')).toContainText('Clique na área do jogo');expect(loads).toBe(1);
 await page.setViewportSize({width:360,height:800});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await expect(page.getByRole('link',{name:'abra no itch.io'})).toHaveAttribute('href','https://cardosorafael164.itch.io/rival-arena-king');
});

test('sem sessão, página protegida leva ao login e erro de credenciais aparece', async ({ page }) => {
  await setup(page,false);
  await page.goto('/perfil.html'); await expect(page).toHaveURL(/login.html/);
  await page.getByLabel('E-mail').fill('erro@example.test');
  await page.getByLabel('Senha',{exact:true}).fill('senhaerrada');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page.locator('[data-auth-message]')).toContainText('Credenciais inválidas');
});
test('login rejeita redirecionamento externo e mantém sessão ao navegar', async ({ page }) => {
  await setup(page,false); await page.goto('/login.html?redirect=https://example.org');
  await page.getByLabel('E-mail').fill('qa@example.test');
  await page.getByLabel('Senha',{exact:true}).fill('TesteSenha#123');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page).toHaveURL(/homepage.html$/);
  await page.goto('/times.html'); await expect(page).toHaveURL(/times.html$/);
  expect(await page.evaluate(()=>sessionStorage.getItem('qa-recovery-count'))).toBeNull();
});
async function preencherCadastro(page) {
  await page.getByLabel('Nome',{exact:true}).fill('Jogador QA');
  await page.getByLabel('Nome de usuário',{exact:true}).fill('jogador_qa');
  await page.getByLabel('E-mail',{exact:true}).fill('qa@example.test');
  await page.getByLabel('Senha',{exact:true}).fill('TesteSenha#123');
  await page.getByLabel('Confirmar senha',{exact:true}).fill('TesteSenha#123');
}

for (const query of ['', '?redirect=https://example.org']) test('cadastro com sessão entra na arena e mantém login '+(query?'com destino externo':'sem destino'),async({page})=>{
  await setup(page,false);await page.goto('/cadastro.html'+query);
  await page.evaluate(user=>{
    window.rivalsAuth.client.auth.signUp=async()=>{
      localStorage.setItem('qa-session',JSON.stringify(user));
      return {data:{user,session:{user,access_token:'qa-test'}},error:null};
    };
  },user);
  await preencherCadastro(page);
  await page.getByRole('button',{name:'Criar conta',exact:true}).click();
  await expect(page).toHaveURL(/\/homepage.html$/);
  await page.reload();await expect(page).toHaveURL(/\/homepage.html$/);
  await page.goto('/perfil.html');await expect(page.locator('[data-profile-name]')).toHaveText('Jogador QA');
  expect(await page.evaluate(()=>sessionStorage.getItem('qa-recovery-count'))).toBeNull();
});

test('cadastro sem sessão informa confirmação e permanece na página pública',async({page})=>{
  await setup(page,false);await page.goto('/cadastro.html');
  await page.evaluate(()=>window.rivalsAuth.client.auth.signUp=async()=>({data:{user:{id:'qa-pending'},session:null},error:null}));
  await preencherCadastro(page);
  await page.getByRole('button',{name:'Criar conta',exact:true}).click();
  await expect(page.locator('[data-auth-message]')).toHaveText('Cadastro concluído! Confirme seu e-mail para acessar sua conta.');
  await expect(page).toHaveURL(/\/cadastro.html$/);
  expect(await page.evaluate(()=>localStorage.getItem('qa-session'))).toBeNull();
  await expect(page.getByLabel('Nome',{exact:true})).toHaveValue('');
});

test('cadastro bloqueia username repetido antes de criar a conta',async({page})=>{
  await setup(page,false);await page.goto('/cadastro.html');
  await page.evaluate(()=>{
    window.qaSignupCalled=false;
    window.rivalsAuth.client.rpc=async(name,args)=>{window.qaCheckedUsername=args.p_username;return {data:false,error:null}};
    window.rivalsAuth.client.auth.signUp=async()=>{window.qaSignupCalled=true;return {error:null}};
  });
  await preencherCadastro(page);await page.getByLabel('Nome de usuário',{exact:true}).fill('JOGADOR_QA');
  await page.getByRole('button',{name:'Criar conta',exact:true}).click();
  await expect(page.locator('[data-auth-message]')).toHaveText('Este nome de usuário já está cadastrado. Escolha outro.');
  expect(await page.evaluate(()=>window.qaCheckedUsername)).toBe('jogador_qa');
  expect(await page.evaluate(()=>window.qaSignupCalled)).toBe(false);
  await expect(page.getByLabel('Nome de usuário',{exact:true})).toHaveValue('JOGADOR_QA');
  await expect(page.getByRole('button',{name:'Criar conta',exact:true})).toBeEnabled();
});

test('cadastro trata colisão de username entre verificação e criação',async({page})=>{
  await setup(page,false);await page.goto('/cadastro.html');
  await page.evaluate(()=>{
    let checks=0;
    window.rivalsAuth.client.rpc=async()=>({data:++checks===1,error:null});
    window.rivalsAuth.client.auth.signUp=async()=>({error:{code:'unexpected_failure',message:'Database error saving new user'}});
  });
  await preencherCadastro(page);await page.getByRole('button',{name:'Criar conta',exact:true}).click();
  await expect(page.locator('[data-auth-message]')).toHaveText('Este nome de usuário já está cadastrado. Escolha outro.');
  await expect(page).toHaveURL(/cadastro.html$/);
});

test('cadastro interrompe envio se verificação de username falha',async({page})=>{
  await setup(page,false);await page.goto('/cadastro.html');
  await page.evaluate(()=>{
    window.qaSignupCalled=false;
    window.rivalsAuth.client.rpc=async()=>({data:null,error:{message:'Indisponível'}});
    window.rivalsAuth.client.auth.signUp=async()=>{window.qaSignupCalled=true;return {error:null}};
  });
  await preencherCadastro(page);await page.getByRole('button',{name:'Criar conta',exact:true}).click();
  await expect(page.locator('[data-auth-message]')).toHaveText('Não foi possível verificar o nome de usuário. Tente novamente.');
  expect(await page.evaluate(()=>window.qaSignupCalled)).toBe(false);
});

test('cadastro recusado preserva campos e permite tentar novamente',async({page})=>{
  await setup(page,false);await page.goto('/cadastro.html');
  await page.evaluate(()=>window.rivalsAuth.client.auth.signUp=async()=>({data:{session:null},error:{message:'Não foi possível criar esta conta.'}}));
  await preencherCadastro(page);
  await page.getByRole('button',{name:'Criar conta',exact:true}).click();
  await expect(page.locator('[data-auth-message]')).toHaveText('Não foi possível criar esta conta.');
  await expect(page).toHaveURL(/\/cadastro.html$/);
  await expect(page.getByLabel('Nome',{exact:true})).toHaveValue('Jogador QA');
  await expect(page.getByRole('button',{name:'Criar conta',exact:true})).toBeEnabled();
});

test('perfil carrega, salva pela API e faz logout', async ({ page }) => {
  await setup(page);
  let profile = { nome:'Jogador QA',username:'jogadorqa',bio:'Minha bio',avatar_url:'',vitorias:3,pontuacao_ranking:30 };
  await page.route('**/api/jogadores/*',async route => {
    if(route.request().method()==='PATCH')profile={...profile,...route.request().postDataJSON()};
    await route.fulfill({json:{data:profile}});
  });
  await page.goto('/perfil.html'); await expect(page.locator('[data-profile-name]')).toHaveText('Jogador QA');
  await page.getByRole('button',{name:'Editar perfil'}).click();
  await page.getByLabel('Nome',{exact:true}).fill('Nome atualizado');
  await page.getByLabel('Bio',{exact:true}).fill('Bio atualizada');
  await page.getByRole('button',{name:'Salvar alterações'}).click();
  await expect(page.locator('[data-profile-name]')).toHaveText('Nome atualizado');
  await page.getByRole('button',{name:'Sair',exact:true}).click();
  await expect(page).toHaveURL(/login.html$/);
});
test('banner do perfil salva, recarrega, falha com segurança e permite remover',async({page})=>{
 await setup(page);
 const banner='https://images.example.test/banner.png',broken='https://images.example.test/broken.png',writes=[];
 let profile={nome:'Jogador QA',username:'jogadorqa',bio:'',avatar_url:'',banner_url:'',vitorias:0,pontuacao_ranking:0};
 await page.route('**/api/jogadores/*',route=>{
  if(route.request().method()==='PATCH'){const body=route.request().postDataJSON();writes.push(body);profile={...profile,...body};}
  return route.fulfill({json:{data:profile}});
 });
 await page.route(banner,route=>route.fulfill({path:require('node:path').join(__dirname,'..','BANNER1.png')}));
 await page.route(broken,route=>route.fulfill({status:404,body:'Not found'}));
 await page.goto('/perfil.html');await page.getByRole('button',{name:'Editar perfil',exact:true}).click();
 await page.getByLabel('Link do banner',{exact:true}).fill(banner);
 await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();
 await expect(page.locator('[data-profile-banner]')).toBeVisible();
 await expect(page.locator('.profile-cover')).toHaveClass(/has-custom-banner/);
 expect(writes[0].banner_url).toBe(banner);
 await page.reload();await expect(page.locator('[data-profile-banner]')).toBeVisible();
 await page.getByRole('button',{name:'Editar perfil',exact:true}).click();
 await expect(page.getByLabel('Link do banner',{exact:true})).toHaveValue(banner);
 await page.getByLabel('Link do banner',{exact:true}).fill(broken);
 await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();
 await expect(page.locator('#profile-banner-hint')).toContainText('Não foi possível carregar');
 await expect(page.locator('[data-profile-banner]')).toBeHidden();
 await expect(page.locator('.profile-cover')).not.toHaveClass(/has-custom-banner/);
 await page.getByLabel('Link do banner',{exact:true}).fill('');
 await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();
 await expect(page.locator('[data-auth-message]')).toHaveText('Perfil atualizado.');
 expect(writes.at(-1).banner_url).toBe('');
 await page.reload();await expect(page.locator('[data-profile-name]')).toHaveText('Jogador QA');
 await expect(page.locator('[data-profile-banner]')).toBeHidden();
 await expect(page.locator('#profile-banner-hint')).not.toContainText('Não foi possível carregar');
});

test('logout responde mesmo com a consulta do perfil ainda carregando',async({page})=>{
 await setup(page);
 let release;const gate=new Promise(resolve=>release=resolve);
 await page.route('**/api/jogadores/*',async route=>{await gate;await route.fulfill({json:{data:{nome:'QA',username:'qa'}}}).catch(()=>{});});
 const started=page.waitForRequest('**/api/jogadores/*');
 try{
  await page.goto('/perfil.html');await started;
  await page.getByRole('button',{name:'Sair',exact:true}).click();
  await expect(page).toHaveURL(/login.html$/);
 }finally{release();}
});
for (const width of [360,768,1440]) test(`menu e layout em ${width}px`,async({page})=>{
  await setup(page); await page.setViewportSize({width,height:900});
  for(const file of ['perfil.html','campeonatos.html','times.html','comunidade.html','homepage.html','partidas.html']) {
    await page.goto('/'+file);
    await expect(page.locator('.menu-toggle')).toBeVisible();
    await page.locator('.menu-toggle').click();
    await expect(page.locator('.mobile-menu')).toHaveClass(/open/);
    await expect(page.locator('.mobile-menu a[href="times.html"]')).toBeVisible();
    const fits = await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
    expect(fits,file).toBeTruthy();
  }
});
test('comunidades: entrar, publicar texto seguro, curtir, editar, excluir e sair',async({page})=>{
 await setup(page);
 let joined=false,liked=false,posts=[];
 let community={id_comunidade:1,nome:'Comunidade QA',slug:'comunidade-qa',categoria:'FPS',jogo:'Valorant',descricao:'Descrição QA',id_criador:'outro',imagem_url:''};
 const current=()=>({...community,membros_comunidade:[{count:joined?2:1}]});
 page.on('dialog',dialog=>dialog.accept());
 await page.route('**/api/**',async route=>{
  const req=route.request(),url=new URL(req.url()),method=req.method(),p=url.pathname;
  let data;
  if(p==='/api/minhas-comunidades')data=joined?[{id_comunidade:community.id_comunidade,papel:'membro'}]:[];
  else if(/\/comunidades\/\d+\/membros$/.test(p)){
   if(method==='POST')joined=true;
   if(method==='DELETE')joined=false;
   data=joined?[{id_jogador:user.id,papel:'membro',jogadores:{username:'jogadorqa'}}]:[];
  }else if(p==='/api/comunidades' && method==='POST'){
   community={...community,...req.postDataJSON(),id_criador:user.id};joined=true;data=[current()];
  }else if(p==='/api/comunidades')data=url.searchParams.get('minhas')&&!joined?[]:[current()];
  else if(/\/comunidades\/\d+$/.test(p)){
   if(method==='PATCH')community={...community,...req.postDataJSON()};data=current();
  }else if(/\/publicacoes\/\d+\/reacao$/.test(p)){liked=method==='POST';data=[];}
  else if(p==='/api/publicacoes'){
   if(method==='POST')posts.push({id_publicacao:10,...req.postDataJSON(),id_autor:user.id,jogadores:{username:'jogadorqa'},criada_em:'2026-11-17T12:00:00Z'});
   data=posts.map(post=>({...post,reacoes_publicacao:[{count:liked?1:0}],minhas_reacoes:liked?[{id_jogador:user.id}]:[]}));
  }else if(/\/publicacoes\/\d+$/.test(p)){
   if(method==='PATCH')posts[0]={...posts[0],...req.postDataJSON()};
   if(method==='DELETE')posts=[]; data=posts[0]||{};
  }else return route.fulfill({status:404,json:{error:'Rota inesperada'}});
  return route.fulfill({json:{data}});
 });
 await page.goto('/comunidade.html');
 await page.getByRole('button',{name:'Abrir Comunidade QA',exact:true}).first().click();
 await page.getByRole('button',{name:'Entrar na comunidade',exact:true}).click();
 await expect(page.locator('#community-post-form')).toBeVisible();
 await expect(page.locator('#community-members a').first()).toHaveAttribute('href','jogador.html?jogador='+user.id);
 await page.getByLabel('Nova publicação',{exact:true}).fill('Texto <b>literal</b>');
 await page.getByRole('button',{name:'Publicar',exact:true}).click();
 await expect(page.locator('.social-post-text')).toHaveText('Texto <b>literal</b>');
 await expect(page.locator('.social-post-text b')).toHaveCount(0);
 await expect(page.locator('.community-post-heading h4 a')).toHaveAttribute('href','jogador.html?jogador='+user.id);
 await page.getByRole('button',{name:'Curtir · 0',exact:true}).click();
 await expect(page.getByRole('button',{name:'Descurtir · 1',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Editar publicação',exact:true}).click();
 await page.getByLabel('Editar publicação',{exact:true}).fill('Publicação editada');
 await page.getByRole('button',{name:'Salvar publicação',exact:true}).click();
 await expect(page.locator('.social-post-text')).toHaveText('Publicação editada');
 await page.getByRole('button',{name:'Excluir publicação',exact:true}).click();
 await expect(page.locator('.social-post')).toHaveCount(0);
 await page.getByRole('button',{name:'Sair da comunidade',exact:true}).click();
 await expect(page.locator('#community-post-form')).toBeHidden();
 await page.getByRole('link',{name:'Criar comunidade',exact:true}).click();
 await page.locator('#community-form [name="nome"]').fill('Nova comunidade QA');
 await page.getByRole('button',{name:'Salvar comunidade',exact:true}).click();
 await expect(page.locator('#community-detail-title')).toHaveText('Nova comunidade QA');
 await page.getByRole('button',{name:'Editar comunidade',exact:true}).click();
 await page.locator('#community-form [name="nome"]').fill('Comunidade renomeada');
 await page.getByRole('button',{name:'Salvar comunidade',exact:true}).click();
 await expect(page.locator('#community-detail-title')).toHaveText('Comunidade renomeada');
 await page.screenshot({path:'test-results/comunidades-desktop.png',fullPage:true});
 await page.setViewportSize({width:360,height:800});
 await expect(page.locator('.community-search')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 await page.screenshot({path:'test-results/comunidades-mobile.png',fullPage:true});
});
test('carrossel mostra os sete jogos, desliza e abre comunidade com três posts',async({page})=>{
 await setup(page);await page.setViewportSize({width:390,height:900});
 const community={id_comunidade:12,nome:'Minecraft',slug:'minecraft',jogo:'Minecraft',categoria:'Aventura',id_criador:'outro',membros_comunidade:[{count:1}]};
 await page.route('https://avatar.example.test/foto.svg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="pink"/></svg>'}));
 await page.route('https://avatar.example.test/quebrada.png',route=>route.abort());
 await page.route('**/api/**',route=>{
  const p=new URL(route.request().url()).pathname;
  let data=[];
  if(p==='/api/inicio')data={comunidades:[],campeonatos:[],partidas:[],jogos:[]};
  else if(p==='/api/comunidades')data=[community];
  else if(p==='/api/comunidades/12')data=community;
  else if(p==='/api/publicacoes')data=[1,2,3].map(n=>({id_publicacao:n,id_autor:'outro',conteudo:'Publicação inicial '+n,criada_em:'2026-11-20T12:00:00Z',jogadores:{username:'editor',avatar_url:n===1?'https://avatar.example.test/foto.svg':n===2?'https://avatar.example.test/quebrada.png':''},minhas_reacoes:[],reacoes_publicacao:[{count:0}]}));
  return route.fulfill({json:{data}});
 });
 await page.goto('/homepage.html');
 const covers=page.locator('#home-game-carousel a');await expect(covers).toHaveCount(7);
 await expect(covers.nth(0)).toHaveAttribute('href','comunidade.html?comunidade=minecraft');
 await expect(covers.nth(1)).toHaveAttribute('href','comunidade.html?comunidade=hollow-knight');
 await expect(covers.nth(6)).toHaveAttribute('href','comunidade.html?comunidade=resident-evil');
 await page.getByRole('button',{name:'Próximos jogos',exact:true}).click();
 await expect.poll(()=>page.locator('#home-game-carousel').evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
 await page.getByRole('button',{name:'Jogos anteriores',exact:true}).click();
 await expect.poll(()=>page.locator('#home-game-carousel').evaluate(e=>e.scrollLeft)).toBeLessThan(2);
 await page.getByRole('link',{name:'Abrir comunidade de Minecraft',exact:true}).click();
 await expect(page.locator('#community-detail-title')).toHaveText('Minecraft');
 await expect(page.locator('#community-posts .social-post')).toHaveCount(3);
 const avatars=page.locator('.community-post-heading>img');
 await expect(avatars.nth(0)).toHaveAttribute('src','https://avatar.example.test/foto.svg');
 await expect.poll(()=>avatars.nth(0).evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
 await expect(avatars.nth(0)).not.toHaveClass(/is-default-avatar/);
 for(const index of [1,2]){
  await expect(avatars.nth(index)).toHaveAttribute('src','imagens/avatar-padrao.svg');
  await expect(avatars.nth(index)).toHaveClass(/is-default-avatar/);
 }
});

test('home busca dados persistidos e links levam ao confronto e comunidade',async({page})=>{
 await setup(page);
 const queries=[];
 await page.route('**/api/inicio?*',route=>{queries.push(new URL(route.request().url()).searchParams.get('q'));return route.fulfill({json:{data:{comunidades:[{id_comunidade:2,nome:'Comunidade real',membros_comunidade:[{count:3}]}],campeonatos:[{id_campeonato:3,nome:'Copa real',jogo:'Valorant',status:'aberto'}],jogos:['Valorant'],partidas:[{id_partida:9,time_a:{nome:'Alfa'},time_b:{nome:'Beta'},status:'agendada',rodada:1}]}}});});
 await page.goto('/homepage.html');await expect(page.locator('#home-message')).toHaveText('Arena atualizada.');
 await expect(page.getByRole('link',{name:'Abrir comunidade de Minecraft',exact:true})).toHaveAttribute('href','comunidade.html?comunidade=minecraft');
 await expect(page.getByRole('heading',{name:'Comunidades recentes',exact:true})).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Ver confronto'})).toHaveAttribute('href','partidas.html?partida=9');
 await page.locator('#home-search-input').fill('Valorant');await page.getByRole('button',{name:'Pesquisar',exact:true}).click();
 await expect(page.locator('#home-message')).toHaveText('Resultados da busca.');expect(queries).toEqual(['','Valorant']);
});
test('partidas aplica busca, status, times e paginação sem perder o detalhe',async({page})=>{
 await setup(page);const queries=[];
 const match={id_partida:9,id_campeonato:3,time_a:{nome:'Alfa'},time_b:{nome:'Beta'},status:'finalizada',placar_a:2,placar_b:1,rodada:1,campeonatos:{nome:'Copa real',jogo:'Valorant'}};
 await page.route(/\/api\/partidas(?:\?|\/|$)/,route=>{const u=new URL(route.request().url());queries.push(u.searchParams.toString());return route.fulfill({json:u.pathname.endsWith('/9')?{data:match}:{data:[match],hasMore:u.searchParams.get('page')==='1'}});});
 await page.goto('/partidas.html?partida=9&jogo=Valorant');
 await expect(page.locator('#match-detail')).toContainText('Alfa 2 × 1 Beta');
 await expect(page.locator('#match-detail a')).toHaveAttribute('href','campeonatos.html?campeonato=3#matches-list');
 await page.getByRole('button',{name:'Finalizadas',exact:true}).click();await expect.poll(()=>queries.at(-1)).toContain('status=finalizada');
 await page.getByRole('button',{name:'Meus times',exact:true}).click();await expect.poll(()=>queries.at(-1)).toContain('minhas=1');
 await page.getByLabel('Pesquisar time, campeonato ou jogo').fill('Alfa');await page.getByRole('button',{name:'Pesquisar',exact:true}).click();await expect.poll(()=>queries.at(-1)).toContain('q=Alfa');
 await expect(page.locator('#matches-next')).toBeEnabled();await page.locator('#matches-next').click();await expect(page.locator('#matches-page')).toHaveText('Página 2');
 await expect(page.locator('#matches-next')).toBeDisabled();
 await page.getByRole('button',{name:'Limpar filtros'}).click();await expect(page.locator('#matches-page')).toHaveText('Página 1');await expect(page.locator('#matches-context')).toBeEmpty();
});
test('perfil mantém pontuação histórica e vínculo encerrado, e conteúdo seguro',async({page})=>{
 await setup(page);
 await page.route('**/api/jogadores/*',route=>route.fulfill({json:{data:{nome:'Jogador',username:'jogador',bio:'',vitorias:1,pontuacao_ranking:3}}}));
 await page.route('**/api/meu-historico?*',route=>route.fulfill({json:{data:{resultados:[{pontos:3,motivo:'<img src=x onerror=alert(1)>',criado_em:'2026-11-17T12:00:00Z',campeonatos:{nome:'Copa antiga'},partidas:{id_partida:9,time_a:{nome:'Time antigo'},time_b:{nome:'Adversário'},placar_a:2,placar_b:1}}],vinculos:[{status:'inativo',data_entrada:'2026-11-01',data_saida:'2026-11-16',times:{nome:'Time antigo'}}]},hasMore:false}}));
 await page.goto('/perfil.html');await expect(page.locator('#history-results')).toContainText('+3 pontos');
 await expect(page.locator('#history-results')).toContainText('<img src=x onerror=alert(1)>');expect(await page.locator('#history-results img').count()).toBe(0);
 await expect(page.locator('#history-teams')).toContainText('Encerrado');await expect(page.locator('#history-teams')).toContainText('16/11/2026');
});
test('recuperação envia retorno para esta origem e permite definir nova senha',async({page})=>{
 await setup(page,false);
 await page.goto('/login.html');
 await expect(page.getByRole('link',{name:'Esqueci minha senha'})).toBeVisible();
 expect(await page.evaluate(()=>window.qaRecovery)).toBeUndefined();
 await page.getByRole('link',{name:'Esqueci minha senha'}).click();
 await expect(page.locator('[data-recovery-form]')).toBeVisible();
 expect(await page.evaluate(()=>window.qaRecovery)).toBeUndefined();
 await page.getByLabel('E-mail').fill('qa@example.test');await page.getByRole('button',{name:'Enviar link'}).click();
 await expect(page.locator('[data-auth-message]')).toContainText('Se este e-mail estiver cadastrado');
 expect(await page.evaluate(()=>sessionStorage.getItem('qa-recovery-count'))).toBe('1');
 expect(await page.evaluate(()=>window.qaRecovery.redirectTo)).toBe('http://127.0.0.1:3417/redefinir-senha.html');
 await page.evaluate(user=>localStorage.setItem('qa-session',JSON.stringify(user)),user);
 await page.goto('/redefinir-senha.html');await expect(page.locator('[data-password-form]')).toBeVisible();
 await page.getByLabel('Nova senha',{exact:true}).fill('NovaSenha#123');await page.getByLabel('Confirmar nova senha').fill('Diferente#123');
 await page.getByRole('button',{name:'Salvar nova senha'}).click();await expect(page.locator('[data-auth-message]')).toContainText('As senhas precisam ser iguais.');
 expect(await page.evaluate(()=>window.qaPasswordUpdated)).toBeUndefined();
 await page.getByLabel('Confirmar nova senha').fill('NovaSenha#123');await page.getByRole('button',{name:'Salvar nova senha'}).click();
 await expect(page.locator('[data-auth-message]')).toContainText('Senha atualizada');expect(await page.evaluate(()=>window.qaPasswordUpdated)).toBe(true);
 await expect(page.locator('[data-password-form]')).toBeHidden();
});
test('recuperação sem sessão mostra link inválido e não oferece troca de senha',async({page})=>{
 await setup(page,false);await page.goto('/redefinir-senha.html#error=access_denied&error_code=otp_expired');
 await expect(page.locator('[data-auth-message]')).toContainText('O link é inválido ou expirou');await expect(page.locator('[data-password-form]')).toBeHidden();
});
test('falha de rede no login libera nova tentativa',async({page})=>{
 await setup(page,false);await page.goto('/login.html');
 await page.evaluate(()=>window.rivalsAuth.client.auth.signInWithPassword=async()=>{throw Error('rede');});
 await page.getByLabel('E-mail').fill('qa@example.test');await page.getByLabel('Senha',{exact:true}).fill('TesteSenha#123');
 await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.locator('[data-auth-message]')).toContainText('Verifique sua conexão');
 await expect(page.getByRole('button',{name:'Entrar',exact:true})).toBeEnabled();
});
test('API recusa sessão: login preserva destino e não entra em ciclo',async({page})=>{
 await setup(page);await page.route('**/api/jogadores/*',route=>route.fulfill({status:401,json:{error:'Sessão inválida ou expirada.'}}));
 await page.goto('/perfil.html?aba=historico#history-title');await expect(page).toHaveURL(/login.html\?sessao=expirada/);
 await expect(page.locator('[data-auth-message]')).toContainText('Sua sessão expirou');
 expect(new URL(page.url()).searchParams.get('redirect')).toBe('perfil.html?aba=historico#history-title');
});
test('campeonatos lê painel e cria/edita/cancela pela API sem cliente de banco',async({page})=>{
 await setup(page);page.on('dialog',dialog=>dialog.accept());const writes=[];
 let cup={id_campeonato:3,id_criador:user.id,nome:'Copa API',jogo:'Valorant',formato:'eliminatoria',status:'aberto',data_inicio:'2099-01-01',data_fim:'2099-12-31',max_times:2,taxa_inscricao:0,premio:0};
 await page.route('**/api/**',route=>{const req=route.request(),u=new URL(req.url());let data=[];
  if(req.method()==='PATCH'){const body=req.postDataJSON();writes.push({path:u.pathname,body});cup={...cup,...body};data=cup;}
  else if(u.pathname==='/api/campeonatos/3/painel')data={championship:cup,matches:[],teams:[],classification:[]};
  else if(u.pathname==='/api/campeonatos')data=[cup];
  return route.fulfill({json:{data}});
 });
 await page.goto('/campeonatos.html?campeonato=3');await expect(page.locator('#matches-message')).toContainText('Nenhum confronto gerado');
 await page.locator('[data-edit-championship="3"]').click();await page.locator('#championship-form [name="nome"]').fill('Copa editada');
 await page.locator('#championship-form button[type="submit"]').click();await expect(page.locator('#championship-message')).toHaveText('Alterações salvas.');
 await page.locator('[data-cancel-championship="3"]').click();await expect(page.locator('#championship-list')).toContainText('cancelado');
 expect(writes.map(w=>w.path)).toEqual(['/api/campeonatos/3','/api/campeonatos/3']);expect(writes[0].body.id_criador).toBeUndefined();expect(writes[1].body).toEqual({status:'cancelado'});
});
test('campeonatos: busca, jogo, paginação e seleção do campeonato para inscrição',async({page})=>{
 await setup(page);
 const cups=Array.from({length:7},(_,i)=>({id_campeonato:i+1,nome:i===0?'Copa <b>segura</b>':'Copa '+(i+1),jogo:i===0?'LoL':i%2?'Valorant':'Fortnite',formato:'eliminatoria',status:'aberto',max_times:8,data_inicio:'2099-01-01',data_fim:'2099-01-02'}));
 cups.push({...cups[0],id_campeonato:8,nome:'Cancelado oculto',status:'cancelado'},{...cups[0],id_campeonato:9,nome:'HOMOLOG-qa'});
 await page.route('**/api/**',route=>{
  const url=new URL(route.request().url());let data=[];
  if(url.pathname==='/api/campeonatos'&&url.searchParams.get('minhas')!=='1')data=cups;
  if(url.pathname==='/api/times')data=[{id_time:1,id_capitao:user.id,nome:'Time QA',status:'ativo'}];
  return route.fulfill({json:{data}});
 });
 await page.goto('/campeonatos.html');
 const cards=page.locator('.championship-game-card');await expect(cards).toHaveCount(6);
 await expect(page.locator('#championship-explore-message')).toHaveText('7 campeonatos encontrados.');
 await expect(cards.first().locator('.championship-game-name')).toHaveText('Copa <b>segura</b>');
 await expect(cards.locator('b')).toHaveCount(0);
 await page.locator('#championship-explore-next').click();await expect(cards).toHaveCount(1);
 await page.getByRole('button',{name:'League of Legends',exact:true}).click();await expect(cards).toHaveCount(1);
 await expect(cards.first().locator('.championship-game-title')).toHaveText('LoL');
 await cards.first().getByRole('button',{name:'Inscrever time',exact:true}).click();
 await expect(page.locator('#inscricao-form [name=id_campeonato]')).toHaveValue('1');
 await expect(cards.first().getByRole('link',{name:'Ver campeonato',exact:true})).toHaveAttribute('href','campeonatos.html?campeonato=1#matches-list');
 await page.getByRole('button',{name:'Todos',exact:true}).click();
 await page.locator('#championship-search-input').fill('Valorant');await expect(cards).toHaveCount(3);
 await page.locator('#championship-search-input').fill('inexistente');await expect(cards).toHaveCount(0);
 await expect(page.locator('.championship-empty')).toBeVisible();
 await expect(page.locator('#championship-explore-prev')).toBeDisabled();await expect(page.locator('#championship-explore-next')).toBeDisabled();
});

test('campeonatos mostra contagens reais e atualiza após aprovar inscrição',async({page})=>{
 await setup(page);let approved=false;
 const cup={id_campeonato:3,id_criador:user.id,nome:'Copa com inscrições',jogo:'Valorant',formato:'eliminatoria',status:'aberto',max_times:8,data_inicio:'2099-01-01',data_fim:'2099-01-02'};
 const counted=()=>({...cup,times_confirmados:[{count:approved?4:3}],times_pendentes:[{count:approved?1:2}]});
 await page.route('**/api/**',route=>{
  const req=route.request(),url=new URL(req.url());let data=[];
  if(url.pathname==='/api/campeonatos')data=[counted()];
  else if(url.pathname==='/api/inscricoes/1'&&req.method()==='PATCH'){expect(req.postDataJSON()).toEqual({status:'aprovada'});approved=true;data={};}
  else if(url.pathname==='/api/inscricoes')data=[{id_inscricao:1,id_time:2,id_campeonato:3,status:approved?'aprovada':'pendente',times:{nome:'Time convidado',id_capitao:'outro'},campeonatos:cup}];
  return route.fulfill({json:{data}});
 });
 await page.goto('/campeonatos.html');
 const counts=page.locator('.championship-game-card .championship-team-counts');
 await expect(counts).toContainText('3 de 8 times confirmados');await expect(counts).toContainText('2 aguardando aprovação');
 await expect(page.locator('#championship-list')).toContainText('3 de 8 times confirmados');
 await page.locator('#inscricao-list').getByRole('button',{name:'Aprovar',exact:true}).click();
 await expect(counts).toContainText('4 de 8 times confirmados');await expect(counts).toContainText('1 aguardando aprovação');
 await expect(page.locator('#championship-list')).toContainText('4 de 8 times confirmados');
});

test('meus times: criar, convidar, cancelar convite, transferir capitania e sair',async({page})=>{
 await setup(page);page.on('dialog',dialog=>dialog.accept());let created=false,pending=false,captain=true;const writes=[];
 const team=()=>({id_time:1,nome:'Time <b>QA</b>',id_capitao:captain?user.id:'outro',bloqueado:false,membros:[{id_jogador:user.id,username:'jogadorqa',status:'ativo'},{id_jogador:'outro',username:'colega',status:'ativo'},...(pending?[{id_jogador:'convidado',username:'novojogador',status:'pendente'}]:[])]});
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;let data=[];
  if(path==='/api/meus-times')data={times:created?[team()]:[],convites:[]};
  else if(req.method()==='POST'){
   const body=req.postDataJSON();writes.push({path,body});
   if(path==='/api/times')created=true;
   else if(body.acao==='convidar')pending=true;
   else if(body.acao==='remover')pending=false;
   else if(body.acao==='transferir')captain=false;
   else if(body.acao==='sair')created=false;
  }
  return route.fulfill({json:{data}});
 });
 await page.goto('/times.html');await page.getByLabel('Nome do novo time').fill('Time <b>QA</b>');
 await page.locator('#create-team-form').getByRole('button',{name:'Criar time',exact:true}).click();
 await expect(page.locator('#create-team-form')).toBeHidden();await expect(page.locator('#teams-roster-count')).toHaveText('1');
 await expect(page.locator('#team-rosters h3')).toHaveText('Time <b>QA</b>');await expect(page.locator('#team-rosters h3 b')).toHaveCount(0);
 await page.getByLabel('Convidar pelo nome de usuário').fill('novojogador');await page.getByRole('button',{name:'Convidar',exact:true}).click();
 await expect(page.locator('.teams-roster-summary')).toHaveText('2 membros ativos · 1 convite pendente');
 await page.getByRole('button',{name:'Cancelar convite',exact:true}).click();await expect(page.locator('.teams-roster-summary')).toHaveText('2 membros ativos');
 await page.getByRole('button',{name:'Tornar capitão',exact:true}).click();await expect(page.getByRole('button',{name:'Sair do time',exact:true})).toBeVisible();
 await expect(page.getByLabel('Convidar pelo nome de usuário')).toHaveCount(0);
 await page.getByRole('button',{name:'Sair do time',exact:true}).click();await expect(page.locator('#create-team-form')).toBeVisible();
 expect(writes.map(w=>w.body)).toEqual([{nome:'Time <b>QA</b>'},{acao:'convidar',username:'novojogador'},{acao:'remover',id_jogador:'convidado'},{acao:'transferir',id_jogador:'outro'},{acao:'sair'}]);
});

test('meus times: aceitar e recusar convites preserva bloqueio do elenco',async({page})=>{
 await setup(page);let accepted=false,refused=false;
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname;let data=[];
  if(path==='/api/meus-times')data={times:accepted?[{id_time:1,nome:'Time competitivo',id_capitao:'outro',bloqueado:true,membros:[{id_jogador:user.id,username:'jogadorqa',status:'ativo'}]}]:[],convites:[...(!accepted?[{id_time:1,nome:'Time competitivo'}]:[]),...(!refused?[{id_time:2,nome:'Segundo convite'}]:[])]};
  else if(req.method()==='POST'){const body=req.postDataJSON();if(body.acao==='aceitar')accepted=true;if(body.acao==='recusar')refused=true;}
  return route.fulfill({json:{data}});
 });
 await page.goto('/times.html');await expect(page.locator('#teams-invite-count')).toHaveText('2');
 await page.locator('#team-invites article').filter({hasText:'Time competitivo'}).getByRole('button',{name:'Aceitar',exact:true}).click();
 await expect(page.locator('#teams-invite-count')).toHaveText('1');await expect(page.getByRole('button',{name:'Sair do time',exact:true})).toBeDisabled();
 await expect(page.locator('.teams-lock-notice')).toBeVisible();
 await page.locator('#team-invites').getByRole('button',{name:'Recusar',exact:true}).click();await expect(page.locator('#teams-invite-count')).toHaveText('0');
 await expect(page.locator('#team-invites .teams-empty')).toBeVisible();
});

test('consulta recusada durante logout não altera o destino para sessão expirada',async({page})=>{
 await setup(page);let release;const gate=new Promise(resolve=>release=resolve);
 await page.route('**/api/jogadores/*',async route=>{await gate;await route.fulfill({status:401,json:{error:'Sessão inválida.'}}).catch(()=>{});});
 const started=page.waitForRequest('**/api/jogadores/*');await page.goto('/perfil.html');await started;
 await page.evaluate(()=>{window.rivalsAuth.client.auth.signOut=async()=>{localStorage.removeItem('qa-session');await new Promise(resolve=>window.releaseQaLogout=resolve);return {error:null};};});
 const refused=page.waitForResponse('**/api/jogadores/*');
 try{
  await page.getByRole('button',{name:'Sair',exact:true}).click();release();await refused;
  await expect(page).toHaveURL(/perfil.html$/);
  await page.evaluate(()=>window.releaseQaLogout());await expect(page).toHaveURL(/login.html$/);
  await expect(page.locator('[data-auth-message]')).toBeHidden();
 }finally{release();}
});
test('recuperação pode ser desativada sem enviar e-mail',async({page})=>{
 await setup(page,false);
 await page.route('**/supabase-config.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+';window.RIVALS_SUPABASE_CONFIG.enablePasswordRecovery=false;'});});
 await page.goto('/login.html');
 await expect(page.locator('[data-recovery-link]')).toBeHidden();
 expect(await page.locator('[data-recovery-link]').evaluate(e=>e.getBoundingClientRect().height)).toBeGreaterThan(0);
 await page.goto('/recuperar-senha.html');await expect(page.locator('[data-auth-message]')).toContainText('indisponível no momento');
 await expect(page.locator('[data-recovery-form]')).toBeHidden();expect(await page.evaluate(()=>window.qaRecovery)).toBeUndefined();
});
