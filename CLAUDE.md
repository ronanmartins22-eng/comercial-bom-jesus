# Comercial Bom Jesus

Quando a pessoa mandar produtos ou preços na conversa (texto ou print) para entrar no site, inclua você mesmo:

1. Veja a lista atual: `git fetch origin +refs/heads/dados:refs/remotes/origin/dados && git show origin/dados:dados.json`. O nome tem de ser igual ao que já existe para atualizar em vez de duplicar.
2. Escreva as mudanças num arquivo de texto, com categorias em MAIÚSCULAS e uma linha por produto:
   `- Nome – R$ 4,75`, `- Bala – 4 por R$ 1,00`, com `(promoção)` no fim só quando a pessoa disser que está em promoção (ela não quer outras etiquetas). Para excluir, uma linha `EXCLUIR` e depois os nomes.
   Sem categoria, o produto existente mantém a sua, e o novo vai para "Outros".
3. Rode `ferramentas/enviar.sh /caminho/lista.txt` e confira o que ele diz que mudou.

A pessoa escolheu deixar o site aberto, sem senha. Nunca grave chave do GitHub (token) no repositório nem peça uma na conversa.
