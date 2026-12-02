const {test,expect}=require('@playwright/test');
async function setup(page,administrator){
 await page.route('**/*',route=>{
  const url=route.request().url();
  if(url.includes('@supabase/supabase-js'))return route.fulfill({contentType:'text/javascript',body:`window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:'qa',user:{id:'00000000-0000-0000-0000-000000000001'}}}}),getUser:async()=>({data:{user:{id:'00000000-0000-0000-0000-000000000001'}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}})};`});
  if(!url.startsWith('http://127.0.0.1:3417/'))return route.abort();
  const path=new URL(url).pathname;
  if(path==='/api/admin/sessao')return route.fulfill({json:{data:{administrador:administrator}}});
  if(path==='/api/admin/jogadores')return route.fulfill({json:{data:[{id_jogador:'00000000-0000-0000-0000-000000000002',nome:'Felipe',username:'lipaobr',bio:'Jogador'}]}});
  if(path==='/api/admin/publicacoes')return route.fulfill({json:{data:[{id_publicacao:1,conteudo:'<img src=x onerror=alert(1)>',jogadores:{nome:'Felipe'}}]}});
  if(path.startsWith('/api/'))return route.fulfill({json:{data:[]}});
  return route.continue();
 });
}
test('painel admin bloqueia usuário comum e oculta menu',async({page})=>{
 await setup(page,false);await page.goto('/admin.html');
 await expect(page.locator('#admin-message')).toHaveText('Esta área é exclusiva da administração do site.');
 await expect(page.locator('#admin-panel')).toBeHidden();
 await expect(page.locator('a[href="admin.html"]')).toHaveCount(0);
});
test('painel admin edita dados, modera conteúdo e cabe no celular',async({page})=>{
 await setup(page,true);await page.goto('/admin.html');
 await expect(page.locator('#admin-list h3')).toHaveText('Felipe');
 await expect(page.locator('a[href="admin.html"]')).toHaveCount(1);
 await page.getByRole('button',{name:'Editar',exact:true}).click();
 await page.getByLabel('Nome',{exact:true}).fill('Felipe Silva');
 const write=page.waitForRequest(r=>r.method()==='PATCH');
 await page.getByRole('button',{name:'Salvar alterações'}).click();
 expect((await write).postDataJSON()).toEqual({nome:'Felipe Silva',username:'lipaobr',bio:'Jogador'});
 await expect(page.locator('#admin-dialog')).not.toBeVisible();
 await page.getByRole('button',{name:'Publicações',exact:true}).click();
 await expect(page.locator('#admin-list p')).toHaveText('<img src=x onerror=alert(1)>');
 await expect(page.locator('#admin-list img')).toHaveCount(0);
 page.on('dialog',dialog=>dialog.accept());
 const deletion=page.waitForRequest(r=>r.method()==='DELETE');
 await page.getByRole('button',{name:'Remover publicação'}).click();
 expect((await deletion).url()).toContain('/api/admin/publicacoes/1');
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:800});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
});
