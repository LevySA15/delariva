-- Graus da faixa preta: de 0 a 10 (padrão IBJJF e o pedido do dono da academia).
--   0 = preta lisa · 1º–6º = preta · 7º e 8º = coral · 9º e 10º = vermelha.
-- As demais faixas (coloridas e infantis) continuam de 0 a 4.
-- Só relaxa a regra antiga (`grau` entre 0 e 4): nenhuma linha existente a viola e o app anterior segue funcionando.

alter table graduacoes drop constraint if exists graduacoes_grau_check;

alter table graduacoes add constraint graduacoes_grau_check check (
  grau between 0 and 4
  or (grau between 5 and 10 and faixa = 'preta' and faixa_categoria = 'adulto')
);
