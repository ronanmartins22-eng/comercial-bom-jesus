// Fecha uma lista em texto com a chave pública do site e acrescenta em caixa.json (ramo dados).
// Uso: node ferramentas/recado.js lista.txt dados.json caixa.json
// Depois de uma linha "EXCLUIR", cada linha é o nome de um produto a excluir.
const fs = require('fs'), Cofre = require('../cofre.js'), L = require('../lista.js');
(async () => {
  const [txt, dados, caixa] = process.argv.slice(2);
  const [põe, tira = ''] = fs.readFileSync(txt, 'utf8').split(/^\s*EXCLUIR:?\s*$/m);
  const { itens, erros } = L.ler(põe, '');
  const fora = tira.split('\n').map(l => l.replace(/^\s*[-•]\s*/, '').trim()).filter(Boolean);
  if (erros.length) { console.error('Linhas que não entendi, nada foi gravado:', erros); process.exit(1); }
  const tudo = [...itens, ...fora.map(n => ({ id: L.id(n), excluir: true }))];
  if (!tudo.length) { console.error('Lista vazia.'); process.exit(1); }
  const { pub } = JSON.parse(fs.readFileSync(dados, 'utf8'));
  if (!pub) { console.error('dados.json ainda não tem chave pública: abra o site num aparelho que edita.'); process.exit(1); }
  const antes = fs.existsSync(caixa) ? JSON.parse(fs.readFileSync(caixa, 'utf8')) : [];
  fs.writeFileSync(caixa, JSON.stringify([...antes, await Cofre.recado(tudo, pub)]));
  console.log(`${itens.length} para adicionar ou atualizar, ${fora.length} para excluir`);
})();
