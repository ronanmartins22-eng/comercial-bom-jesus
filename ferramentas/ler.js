// Mostra a lista atual. Uso: SENHA='...' node ferramentas/ler.js   (lê o ramo origin/dados; rode git fetch antes)
const { execFileSync } = require('child_process'), Cofre = require('../cofre.js'), L = require('../lista.js');
const arq = n => { try { return JSON.parse(execFileSync('git', ['show', 'origin/dados:' + n], { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 })); } catch (e) { return null; } };
(async () => {
  const p = arq('dados.json'), c = { sal: p.sal, chave: await Cofre.derivar(process.env.SENHA || '', p.sal) };
  const { lista } = await Cofre.juntarCaixa(await Cofre.abrir(p, c), arq('caixa.json') || []);
  for (const cat of [...new Set(lista.map(x => x.cat))]) console.log(`**${cat.toLocaleUpperCase('pt-BR')}**\n${lista.filter(x => x.cat === cat).map(L.linha).join('\n')}\n`);
})().catch(e => { console.error(e.message === 'senha' ? 'Senha incorreta.' : e); process.exit(1); });
