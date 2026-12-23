# Comercial Bom Jesus

Tabela de preços da equipe, em página estática (GitHub Pages, ramo `main`).

- A lista fica em `dados.json`, no ramo `dados`, **criptografada** com a senha da equipe (PBKDF2 + AES-GCM). Este repositório é público: nunca coloque aqui preços, senha ou chave em texto aberto.
- Ver a lista pede a senha da equipe. Editar pede também uma chave do GitHub (fine-grained token) só deste repositório, com Contents em "Read and write".
- `lista.js` lê listas em texto, `cofre.js` cuida da criptografia e do GitHub, `app.js` é a página.
- Se alguém sair da equipe: troque a senha na aba Editar lista e, se a pessoa tinha a chave, apague-a no GitHub e crie outra.
- `caixa.json`, no ramo `dados`, recebe produtos já criptografados com a chave pública do site (`ferramentas/enviar.sh`). O site junta à lista ao abrir.
