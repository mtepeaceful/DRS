-- As pinturas especiais e os acabamentos metálico, cromado e camaleão passam a
-- sair nos baús, e todo mundo começa do zero. O carro guardado com um que a
-- pessoa não ganhou volta para a pintura oficial; na "sua pintura" só o
-- acabamento volta para o original, e as cores ficam. Carro do god mode não muda.
CREATE FUNCTION pg_temp.so_com_o_que_tem(carro jsonb, colecao jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN jsonb_typeof(carro) IS DISTINCT FROM 'object' THEN carro
    WHEN carro ->> 'godMode' = 'true' OR carro ->> 'pintura' IS NULL THEN carro
    WHEN carro ->> 'pintura' LIKE 'sua.%' THEN
      CASE
        WHEN (split_part(carro ->> 'pintura', '.', 6) = 'm' AND NOT colecao ? 'acabamento:metalico')
          OR (split_part(carro ->> 'pintura', '.', 6) = 'c' AND NOT colecao ? 'acabamento:cromado')
          OR (split_part(carro ->> 'pintura', '.', 6) = 'i' AND NOT colecao ? 'acabamento:iridescente')
        THEN jsonb_set(carro, '{pintura}', to_jsonb(
          regexp_replace(carro ->> 'pintura', '^((?:[^.]*\.){5})[mci]\.', '\1p.')
        ))
        ELSE carro
      END
    WHEN colecao ? ('pintura:' || (carro ->> 'pintura')) THEN carro
    ELSE jsonb_set(carro, '{pintura}', 'null'::jsonb)
  END
$$;--> statement-breakpoint
UPDATE "garagens" AS g
SET "vagas" = nova.vagas
FROM (
  SELECT
    antes.usuario_id,
    jsonb_agg(
      pg_temp.so_com_o_que_tem(vaga.carro, coalesce(c.inventario -> 'colecao', '{}'::jsonb))
      ORDER BY vaga.ordem
    ) AS vagas
  FROM "garagens" AS antes
  LEFT JOIN "carteiras" AS c ON c.usuario_id = antes.usuario_id
  CROSS JOIN LATERAL jsonb_array_elements(antes.vagas) WITH ORDINALITY AS vaga(carro, ordem)
  GROUP BY antes.usuario_id
) AS nova
WHERE nova.usuario_id = g.usuario_id AND nova.vagas IS DISTINCT FROM g.vagas;--> statement-breakpoint
DROP FUNCTION pg_temp.so_com_o_que_tem(jsonb, jsonb);
