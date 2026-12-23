#!/bin/bash
# Junta uma lista em texto à lista do site. Uso: ferramentas/enviar.sh /caminho/lista.txt
set -e
raiz=$(cd "$(dirname "$0")/.." && pwd); lista=$(realpath "$1"); tmp=$(mktemp -d)
trap 'git -C "$raiz" worktree remove --force "$tmp/d" 2>/dev/null; rm -rf "$tmp"' EXIT
git -C "$raiz" worktree add -q --detach "$tmp/d"
for i in 1 2 3; do
  git -C "$raiz" fetch -q origin +refs/heads/dados:refs/remotes/origin/dados
  git -C "$tmp/d" checkout -q --detach -f origin/dados
  node "$raiz/ferramentas/atualizar.js" "$lista" "$tmp/d/dados.json"
  git -C "$tmp/d" commit -qam "Atualiza a lista"
  git -C "$tmp/d" push -q origin HEAD:refs/heads/dados && { echo Enviado; exit 0; }
done
exit 1
