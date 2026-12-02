# Rivals Arena

O Rivals Arena é uma plataforma para jogadores encontrarem comunidades, montarem times e participarem de campeonatos.

## Acesse o projeto

- **Site:** [rivals-arena-beta.vercel.app](https://rivals-arena-beta.vercel.app/)
- **Código-fonte:** [GitHub — Rivals Arena](https://github.com/PalafozLuz/Rivals-Arena)

## Objetivo

Reunir em um só lugar as ferramentas para jogadores se conhecerem, organizarem equipes e acompanharem competições e partidas.

## O que o sistema oferece

- Cadastro, login e perfil de jogador.
- Criação de times, convites e gerenciamento de membros.
- Comunidades de jogos com publicações e reações.
- Criação e inscrição em campeonatos.
- Partidas, resultados e classificação.
- Ranking geral de jogadores e times, acessível pelo menu.
- Painel de administração para editar perfis, times, campeonatos e comunidades e remover publicações.
- Rival Arena King incorporado na página “Nosso jogo”, para jogar no navegador.
- Páginas adaptadas para celular e computador.

## Tecnologias

- HTML, CSS e JavaScript.
- Node.js e Express na API.
- PostgreSQL e Supabase para banco de dados e autenticação.
- Vercel para publicação do site.

## Como executar localmente

É necessário ter **Node.js 22** instalado.

1. Baixe o repositório ou clone-o:

   ```bash
   git clone https://github.com/PalafozLuz/Rivals-Arena.git
   cd Rivals-Arena
   ```

2. Instale as dependências e inicie o servidor:

   ```bash
   npm install
   npm start
   ```

3. Abra [http://localhost:3000](http://localhost:3000).

O projeto já aponta para a configuração pública do Supabase em `supabase-config.js`. Para usar outro projeto Supabase, configure `SUPABASE_URL` e `SUPABASE_ANON_KEY` no arquivo `.env`, seguindo o modelo `.env.example`. Use somente a chave pública `anon`; nunca coloque uma chave `service_role` no navegador.

## Banco de dados

Para criar um banco novo, execute `schema.sql` no Supabase. Depois, aplique as migrations nesta ordem:

1. [001 — Integridade competitiva](migrations/001_integridade_competitiva.sql)
2. [002 — Ciclo competitivo](migrations/002_ciclo_competitivo.sql)
3. [003 — Membros dos times](migrations/003_membros_times.sql)
4. [004 — Edição de campeonatos](migrations/004_edicao_campeonatos.sql)
5. [Comunidades integradas](supabase/migrations/20261117215510_comunidades_integradas.sql)
6. [Nome de usuário único](supabase/migrations/20261120220301_username_unico_sem_renomear.sql)
7. [Banner do perfil](supabase/migrations/20261121003401_perfil_banner.sql)
8. [Administração geral](supabase/migrations/20261202000303_administracao_geral.sql)

O administrador acessa **Administração** no menu. Essa opção aparece apenas para contas autorizadas no banco. O painel permite editar os dados principais e moderar publicações; pontos e resultados seguem as regras das partidas. Para autorizar uma conta em um banco novo, o responsável pelo Supabase deve inserir o ID dela em `arena_privado.administradores` pelo SQL Editor. Não existe opção de se tornar administrador pelo cadastro ou pelo próprio perfil.

No banco original, [configurar-administracao-palafozluz.sql](scripts/configurar-administracao-palafozluz.sql) autoriza a conta `palafozluz`, transfere a capitania da Loud e atualiza os três campeonatos para Copa Valorant Rivals, Liga League of Legends Rivals e Copa Fortnite Rivals. Use esse script depois dos scripts de demonstração; ele valida as contas e os registros antes de alterar qualquer dado.

**Não execute `schema.sql` novamente em um banco que já tenha dados.**

Os scripts [criar-comunidades-jogos.sql](scripts/criar-comunidades-jogos.sql) e [criar-campeonatos-iniciais.sql](scripts/criar-campeonatos-iniciais.sql) inserem conteúdo inicial. Eles esperam que os perfis responsáveis já existam no banco.

## Conteúdo de demonstração

O banco do projeto inclui 22 perfis fictícios identificados como demonstração na bio,
os times Loud, Furia, Mines e Sentinels com cinco integrantes e Lendas do SENAI
com quatro integrantes. Há três campeonatos de demonstração (dois encerrados e
um aberto), nove partidas finalizadas e nove publicações em Valorant, League of
Legends e Fortnite. Alguns integrantes são contas preexistentes, conforme solicitado.
Os resultados foram registrados pelas funções normais do sistema: o ranking
usa os pontos calculados, sem preenchimento manual das pontuações.

Para reproduzir em outro banco, configure o projeto e execute
`node scripts/criar-contas-demonstracao.js --confirmar`; depois, execute
[conteudo-demonstracao.sql](scripts/conteudo-demonstracao.sql) no SQL Editor
administrativo. As contas usam endereços fictícios reservados em `example.com`,
senhas aleatórias não armazenadas e não enviam e-mails. A confirmação automática
de cadastro deve estar habilitada. As sessões temporárias são encerradas.
Os scripts não duplicam o conjunto já criado nem apagam conteúdo existente.

Os complementos usam `--senai` para criar Edivaldo, Kaka e PG e `--elencos` para
criar dez perfis de apoio. Depois, execute respectivamente
[criar-lendas-senai.sql](scripts/criar-lendas-senai.sql) e
[ajustar-elencos-demonstracao.sql](scripts/ajustar-elencos-demonstracao.sql).
Esses complementos esperam as contas `joice`, `palafozluz` e `cardoso` já cadastradas.
O ajuste conclui a liga fictícia antes de trocar elencos e cancela as inscrições
de times com cinco integrantes na copa de Fortnite. Não altera resultados
anteriores nem concede pontos retroativos aos novos integrantes.

## Modelagem e documentação

- [Índice da documentação](docs/README.md)
- Modelo conceitual: [descrição](docs/modelagem/modelo-conceitual.md) · [diagrama](docs/modelagem/modelo-conceitual.svg)
- Modelo lógico e DER: [descrição](docs/modelagem/modelo-logico.md) · [diagrama](docs/modelagem/modelo-logico.svg) · [arquivo Mermaid](docs/modelagem/modelo-logico.mmd)
- [Modelo físico](docs/modelagem/modelo-fisico.md)
- [Dicionário de dados](docs/modelagem/dicionario-dados.md)
- [Requisitos do sistema](docs/requisitos.md)
- [Roteiro de demonstração](docs/roteiro-demonstracao.md)

## Jogo no navegador

A apresentação e a página inicial incluem a chamada “Sem tempo para baixar?”.
O botão “Jogar agora” abre `jogo.html`, disponível sem login. O jogo é carregado
do itch.io somente depois de clicar em “Iniciar jogo”, com opção de tela cheia.
A compatibilidade dos controles no celular depende da versão web do jogo.
Página original: [Rival Arena King](https://cardosorafael164.itch.io/rival-arena-king).

## Pontuação

No ranking, os jogadores recebem 10 pontos por vitória, 5 por empate e 2 por
derrota enquanto fazem parte do elenco ativo na finalização da partida. Os times
acumulam 3 pontos por vitória e 1 por empate nas classificações dos campeonatos.
O organizador registra o resultado, e o banco calcula os pontos automaticamente,
sem duplicar a pontuação quando o mesmo resultado é confirmado novamente.

## Testes

- `npm test` — testes da API e do banco.
- `npm run test:e2e` — testes automatizados das telas; instale o navegador com `npx playwright install chromium` antes da primeira execução.

Na última verificação local, passaram **31 testes de API/banco** e **40 testes de tela**. Os testes de tela usam sessões e dados simulados; isso não substitui a validação de todos os fluxos com contas reais no site publicado.

## O que ainda falta

- Completar a busca da página inicial: ela filtra campeonatos e jogos, mas ainda não pesquisa times nem exibe resultados de comunidades.
- Conferir o recebimento real do e-mail de recuperação após publicar a atualização que habilita “Esqueci minha senha”. Cadastro e login continuam sem confirmação por e-mail.
- Fazer a conferência final dos principais fluxos no site publicado com contas de teste.
