-- Ajuste de demonstração solicitado pelo responsável pelo projeto.
-- Executar como administrador do banco original. Reexecução não duplica pontos.
BEGIN;
DO $adjust$
DECLARE cup bigint; game bigint; n integer; maximum integer; desired integer; delta integer;
 actor uuid:='223b79be-bcbf-425f-b8d9-b31d90f27af5'; cardoso uuid;
 entry record; marker text:='Ajuste de demonstração solicitado - ranking SENAI v1';
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('ranking-senai-v1'));
 IF EXISTS(SELECT 1 FROM public.historico_ranking WHERE motivo=marker) THEN RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.jogadores WHERE id_jogador=actor AND username='palafozluz') THEN RAISE EXCEPTION 'Conta principal inesperada'; END IF;
 SELECT id_jogador INTO STRICT cardoso FROM public.jogadores WHERE username='cardoso';
 IF NOT EXISTS(SELECT 1 FROM public.times WHERE id_time=22 AND nome='Lendas do SENAI') OR
    NOT EXISTS(SELECT 1 FROM public.times WHERE id_time=18 AND nome='Loud') THEN RAISE EXCEPTION 'Times inesperados'; END IF;
 IF (SELECT count(*) FROM public.contratos WHERE id_time=22 AND status='ativo')<>4 THEN RAISE EXCEPTION 'Elenco SENAI inesperado'; END IF;
 IF EXISTS(SELECT 1 FROM public.partidas WHERE id_time_a IN(1,5,10) OR id_time_b IN(1,5,10) OR vencedor IN(1,5,10)) THEN RAISE EXCEPTION 'Exclusão afetaria partidas'; END IF;
 IF (SELECT count(*) FROM public.times WHERE (id_time=1 AND nome='Titans') OR (id_time=5 AND nome='Davi') OR (id_time=10 AND nome='fontcs'))<>3 THEN RAISE EXCEPTION 'Times para excluir não correspondem'; END IF;
 DELETE FROM public.times WHERE id_time IN(1,5,10);
 -- Série fictícia em seis rodadas: os resultados passam pelo processamento normal.
 INSERT INTO public.campeonatos(nome,jogo,descricao,formato,max_times,id_criador,data_inicio,data_fim,status)
 VALUES('Circuito SENAI de Minecraft','Minecraft','Série fictícia de demonstração em seis rodadas entre Lendas do SENAI e Loud. Resultados simulados para apresentar partidas e ranking.','pontos_corridos',2,actor,CURRENT_DATE,CURRENT_DATE+7,'aberto') RETURNING id_campeonato INTO cup;
 PERFORM set_config('request.jwt.claim.sub','',true);
 INSERT INTO public.inscricoes(id_time,id_campeonato,status) VALUES(22,cup,'aprovada'),(18,cup,'aprovada');
 UPDATE public.campeonatos SET status='em_andamento' WHERE id_campeonato=cup;
 FOR n IN 1..6 LOOP
  INSERT INTO public.partidas(id_campeonato,rodada,numero_partida,id_time_a,id_time_b,data_hora)
  VALUES(cup,n,1,22,18,CURRENT_DATE+n*interval '1 day') RETURNING id_partida INTO game;
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 FOR game IN SELECT id_partida FROM public.partidas WHERE id_campeonato=cup ORDER BY rodada LOOP
  PERFORM public.registrar_resultado(game,3,1);
 END LOOP;
 -- Bônus identificados como demonstração, sem atribuir vitórias inexistentes.
 SELECT coalesce(max(pontuacao_ranking),0) INTO maximum FROM public.jogadores WHERE id_jogador NOT IN(actor,cardoso);
 FOR entry IN SELECT * FROM (VALUES(actor,20),(cardoso,40)) AS targets(player_id,extra) LOOP
  desired:=maximum+entry.extra;
  SELECT greatest(desired-pontuacao_ranking,0) INTO delta FROM public.jogadores WHERE id_jogador=entry.player_id;
  INSERT INTO public.historico_ranking(id_jogador,id_campeonato,pontos,motivo) VALUES(entry.player_id,cup,delta,marker);
  UPDATE public.jogadores SET pontuacao_ranking=pontuacao_ranking+delta WHERE id_jogador=entry.player_id;
 END LOOP;
 IF (SELECT id_jogador FROM public.jogadores ORDER BY pontuacao_ranking DESC,vitorias DESC,username LIMIT 1)<>cardoso OR
    (SELECT id_jogador FROM public.jogadores ORDER BY pontuacao_ranking DESC,vitorias DESC,username LIMIT 1 OFFSET 1)<>actor THEN RAISE EXCEPTION 'Ranking individual inesperado'; END IF;
 IF (SELECT id_time FROM public.classificacao_campeonatos GROUP BY id_time ORDER BY sum(pontos) DESC LIMIT 1)<>22 THEN RAISE EXCEPTION 'Ranking de times inesperado'; END IF;
 IF EXISTS(SELECT 1 FROM public.jogadores j WHERE j.pontuacao_ranking<>(SELECT coalesce(sum(h.pontos),0) FROM public.historico_ranking h WHERE h.id_jogador=j.id_jogador)) THEN RAISE EXCEPTION 'Histórico divergente'; END IF;
END;
$adjust$;
COMMIT;
