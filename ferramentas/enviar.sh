#!/bin/bash
# Uso: ferramentas/enviar.sh /caminho/lista.txt   (o texto fica FORA do repositório)
set -e
raiz=$(cd "$(dirname "$0")/.." && pwd); lista=$(realpath "$1"); tmp=$(mktemp -d)
trap 'git -C "$raiz" worktree remove --force "$tmp/d" 2>/dev/null; rm -rf "$tmp"' EXIT
git -C "$raiz" fetch -q origin +refs/heads/dados:refs/remotes/origin/dados
git -C "$raiz" worktree add -q --detach "$tmp/d" origin/dados
[ -f "$tmp/d/dados.json" ] || { echo "O site ainda não foi configurado (falta dados.json)."; exit 1; }
node "$raiz/ferramentas/recado.js" "$lista" "$tmp/d/dados.json" "$tmp/d/caixa.json"
cd "$tmp/d"; git add caixa.json; git commit -qm "Recado na caixa de entrada"
for i in 1 2 3; do git push -q origin HEAD:refs/heads/dados && { echo Enviado; exit 0; }; git fetch -q origin +refs/heads/dados:refs/remotes/origin/dados; git rebase -q origin/dados; done
exit 1
