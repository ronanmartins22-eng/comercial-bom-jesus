// Junta uma lista em texto ao dados.json. Uso: node ferramentas/atualizar.js lista.txt dados.json
// Depois de uma linha "EXCLUIR", cada linha é o nome de um produto a excluir.
const fs = require('fs'), L = require('../lista.js');
const [txt, arq] = process.argv.slice(2), sair = (...m) => { console.error(...m); process.exit(1); };
const [poe, tira = ''] = fs.readFileSync(txt, 'utf8').split(/^\s*EXCLUIR:?\s*$/m), { itens, erros } = L.ler(poe, '');
if (erros.length) sair('Linhas que não entendi, nada foi gravado:', erros);
const d = JSON.parse(fs.readFileSync(arq, 'utf8')), m = new Map(d.lista.map(p => [p.id, p]));
for (const p of itens) {
  const ja = m.get(p.id); p.cat = [...m.values()].map(q => q.cat).find(c => L.limpa(c) === L.limpa(p.cat)) || p.cat || ja?.cat || 'Outros';
  console.log(ja ? `atualizado: ${L.linha(ja).slice(2)}  ->  ${L.linha(p).slice(2)}` : `novo em ${p.cat}: ${L.linha(p).slice(2)}`); m.set(p.id, p);
}
for (const n of tira.split('\n').map(l => l.replace(/^\s*[-•]\s*/, '').trim()).filter(Boolean)) m.delete(L.id(n)) ? console.log('excluído: ' + n) : sair('Não achei para excluir, nada foi gravado: ' + n);
fs.writeFileSync(arq, JSON.stringify({ v: Math.max(Date.now(), d.v + 1), lista: [...m.values()] }, null, 1)); console.log(`total: ${m.size}`);
