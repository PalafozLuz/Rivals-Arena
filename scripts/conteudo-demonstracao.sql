-- Executar após criar-contas-demonstracao.js --confirmar, em conexão administrativa.
-- DML executada com RLS e identidades das contas fictícias; sem modificar o esquema.
-- Não apaga conteúdo existente. Uma transação cria o conjunto completo uma única vez.
BEGIN;
SET LOCAL ROLE authenticated;
DO $demo$
DECLARE
  ids uuid[]; owner_id uuid; teams bigint[]:=ARRAY[]::bigint[]; team_id bigint;
  cup_id bigint; community_id bigint; match_record record; i integer; c integer;
  n integer; community_slug text; body text;
  usernames text[]:=ARRAY['lipaoBr','angelo_cheese','isaquegnking','murilogameplays','emolgaex19','veelamour','fidalgo_lara','tperdeprojon','mrliodas'];
  display_names text[]:=ARRAY['Felipe','Angelo','Isaque','Murilo','Eric','Lorena','Lara','Thalles','Lucas'];
  names text[]:=ARRAY['Loud','Furia','Mines','Sentinels'];
  cups text[]:=ARRAY['Demo Arena - Copa Valorant','Demo Arena - Liga League of Legends','Demo Arena - Copa Fortnite'];
  games text[]:=ARRAY['Valorant','League of Legends','Fortnite'];
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('rivals-arena-demonstracao-v1'));
  FOR i IN 1..9 LOOP
    SELECT id_jogador INTO STRICT owner_id FROM public.jogadores WHERE lower(username)=lower(usernames[i]);
    ids:=array_append(ids,owner_id);
  END LOOP;
  IF (SELECT count(*) FROM public.campeonatos WHERE nome=ANY(cups) AND id_criador=ids[9])=3 THEN RETURN; END IF;
  IF EXISTS(SELECT 1 FROM public.times WHERE nome=ANY(names)) OR EXISTS(SELECT 1 FROM public.campeonatos WHERE nome=ANY(cups)) THEN
    RAISE EXCEPTION 'Já existe conteúdo com estes nomes; nada foi alterado.';
  END IF;
  FOR i IN 1..9 LOOP
    PERFORM set_config('request.jwt.claim.sub',ids[i]::text,true);
    UPDATE public.jogadores SET nome=display_names[i],bio='Conta fictícia de demonstração do Rivals Arena. Usada para mostrar equipes, comunidades e resultados.' WHERE id_jogador=ids[i];
  END LOOP;
  FOR i IN 1..4 LOOP
    PERFORM set_config('request.jwt.claim.sub',ids[i]::text,true);
    INSERT INTO public.times(nome,id_capitao) VALUES(names[i],ids[i]) RETURNING id_time INTO team_id;
    teams:=array_append(teams,team_id);
    PERFORM public.gerenciar_membro(team_id,'convidar',usernames[i+4]);
    PERFORM set_config('request.jwt.claim.sub',ids[i+4]::text,true);
    PERFORM public.gerenciar_membro(team_id,'aceitar');
  END LOOP;
  FOR c IN 1..3 LOOP
    PERFORM set_config('request.jwt.claim.sub',ids[9]::text,true);
    INSERT INTO public.campeonatos(nome,jogo,descricao,formato,max_times,id_criador,data_inicio,data_fim,status)
    VALUES(cups[c],games[c],'Campeonato fictício de demonstração do Rivals Arena. Sem cobrança ou prêmio real.',
      CASE WHEN c=2 THEN 'pontos_corridos' ELSE 'eliminatoria' END,CASE WHEN c=3 THEN 8 ELSE 4 END,ids[9],CURRENT_DATE,CURRENT_DATE+7,'aberto')
    RETURNING id_campeonato INTO cup_id;
    FOR i IN 1..4 LOOP
      PERFORM set_config('request.jwt.claim.sub',ids[i]::text,true);
      INSERT INTO public.inscricoes(id_time,id_campeonato) VALUES(teams[i],cup_id);
    END LOOP;
    PERFORM set_config('request.jwt.claim.sub',ids[9]::text,true);
    -- O campeonato aberto fica com dois times confirmados e dois pendentes.
    UPDATE public.inscricoes SET status='aprovada' WHERE id_campeonato=cup_id AND (c<>3 OR id_time=ANY(teams[1:2]));
    IF c<>3 THEN
      PERFORM public.gerar_confrontos(cup_id);
      IF c=1 THEN
        FOR n IN 1..2 LOOP
          FOR match_record IN SELECT id_partida FROM public.partidas WHERE id_campeonato=cup_id AND rodada=n ORDER BY numero_partida LOOP
            PERFORM public.registrar_resultado(match_record.id_partida,2,1);
          END LOOP;
        END LOOP;
      ELSE
        FOR match_record IN SELECT id_partida FROM public.partidas WHERE id_campeonato=cup_id ORDER BY rodada,numero_partida LIMIT 2 LOOP
          PERFORM public.registrar_resultado(match_record.id_partida,1,1);
        END LOOP;
      END IF;
    END IF;
  END LOOP;
  FOREACH community_slug IN ARRAY ARRAY['valorant','league-of-legends','fortnite'] LOOP
    SELECT id_comunidade INTO STRICT community_id FROM public.comunidades WHERE slug=community_slug;
    FOR i IN 1..3 LOOP
      PERFORM set_config('request.jwt.claim.sub',ids[i]::text,true);
      INSERT INTO public.membros_comunidade(id_comunidade,id_jogador) VALUES(community_id,ids[i]) ON CONFLICT DO NOTHING;
      body:=CASE i
        WHEN 1 THEN '[Demonstração] Estamos organizando partidas amistosas. Qual horário seria melhor para jogar em equipe?'
        WHEN 2 THEN '[Demonstração] Prefiro jogar à noite! Quero treinar a comunicação com o time antes do próximo campeonato.'
        ELSE '[Demonstração] Boa ideia! Podemos começar com uma partida de aquecimento e depois combinar as funções de cada jogador.' END;
      INSERT INTO public.publicacoes(id_comunidade,id_autor,conteudo) VALUES(community_id,ids[i],body);
    END LOOP;
  END LOOP;
END;
$demo$;
COMMIT;
