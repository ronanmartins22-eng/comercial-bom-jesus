# Comercial Bom Jesus

Quando a pessoa mandar produtos ou preços na conversa (texto ou print) para entrar no site:

1. Escreva a lista num arquivo **fora do repositório** (scratchpad), uma linha por produto, com categorias em MAIÚSCULAS:
   `- Nome – R$ 4,75`, `- Bala – 4 por R$ 1,00`, com `(novo)` ou `(confirmar)` no fim se for o caso. Para excluir, uma linha `EXCLUIR` e depois os nomes.
2. Sem categoria, o produto já existente mantém a sua, e o novo vai para "Outros". O nome tem de ser igual ao que já existe para atualizar em vez de duplicar.
3. Rode `ferramentas/enviar.sh /caminho/lista.txt`. O texto vai criptografado para o ramo `dados`, e o site junta sozinho.

4. Para ver a lista atual (conferir nomes iguais antes, e o resultado depois):
   `git fetch origin +refs/heads/dados:refs/remotes/origin/dados && SENHA='...' node ferramentas/ler.js`

A pessoa dona do site autorizou o Claude a usar a senha da equipe. Se ela não estiver na conversa, peça. A chave do GitHub não é necessária: não peça.

O repositório é público: nunca grave preços nem a senha em texto aberto, nem em mensagens de commit.
