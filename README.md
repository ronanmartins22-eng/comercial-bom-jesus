# Comercial Bom Jesus

Tabela de preços da equipe, em página estática (GitHub Pages, ramo `main`).

- A lista fica em `dados.json`, no ramo `dados`. Quem tem o link vê, sem senha.
- Quem abre pelo link da equipe (`.../#equipe=CHAVE`) edita direto. A CHAVE é um fine-grained token só deste repositório, com Contents em "Read and write"; ela viaja no link e fica no aparelho, nunca neste repositório.
- `lista.js` lê listas em texto, `github.js` lê e grava no GitHub, `app.js` é a página.
