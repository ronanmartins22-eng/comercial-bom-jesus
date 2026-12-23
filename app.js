{
const $ = i => document.getElementById(i), L = Lista, CHAVE = 'tabela-precos-v1';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const soma = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
// base = última lista recebida; mud = { id: produto alterado | null se excluído } que ainda falta enviar
let base = [], versao = 0, caixa = [], mud = {}, aba = 'produtos', cat = '', editando = null, tempo, desfaz;
// c = { sal, chave } da senha da equipe; acesso = chave do GitHub, só em quem edita
let c = null, acesso = '', enviando = false, denovo = false, erroEnvio = '', espera;
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem('cbj-' + k)) ?? d; } catch (e) { return d; } };
const por = (k, v) => { try { v == null ? localStorage.removeItem('cbj-' + k) : localStorage.setItem('cbj-' + k, JSON.stringify(v)); } catch (e) {} };
const TEXTO = { rede: 'Sem conexão com o GitHub. Verifique a internet.', acesso: 'O GitHub recusou a chave de acesso. Ela pode ter vencido, estar incompleta ou sem permissão de escrita em Contents.', senha: 'Senha incorreta.' };
const texto = e => TEXTO[e.message] || 'Algo deu errado. Tente de novo.';

function produtos() {
  const m = new Map(base.map(p => [p.id, p]));
  for (const id in mud) mud[id] ? m.set(id, mud[id]) : m.delete(id);
  return [...m.values()];
}
function categorias(ps) {
  const v = [...new Set([...base, ...ps].map(p => p.cat))].filter(c => c !== 'Outros' && ps.some(p => p.cat === c));
  return ps.some(p => p.cat === 'Outros') ? [...v, 'Outros'] : v;
}
function aplicar(novas, msg) {
  const antes = new Map(produtos().map(p => [p.id, p])), volta = {};
  for (const id in novas) volta[id] = antes.get(id) || null;
  mudar(novas); avisar(msg, () => mudar(volta));
}
function mudar(novas) { mud = { ...mud, ...novas }; por('mud', mud); tudo(); clearTimeout(espera); espera = setTimeout(enviar, 1200); }

const juntar = (lista, m) => { const r = new Map(lista.map(p => [p.id, p])); for (const id in m) m[id] ? r.set(id, m[id]) : r.delete(id); return [...r.values()]; };
function receber(pacote, cofre, cx) { base = cofre.lista; versao = pacote.v; caixa = cx; por('copia2', { pacote, caixa }); }
const abrirTudo = async (r, k) => Cofre.juntarCaixa(await Cofre.abrir(r.pacote, k), r.caixa);
// Junta as alterações à lista mais nova do GitHub e grava. nova = { sal, chave } quando troca a senha.
async function gravar(nova, sempre) {
  for (let i = 0; i < 5; i++) {
    const m = { ...mud }, r = await Cofre.buscar(acesso, true); if (!r) throw new Error('rede');
    const velho = await Cofre.abrir(r.pacote, c), junto = await Cofre.juntarCaixa(velho, r.caixa), cofre = { ...junto, lista: juntar(junto.lista, m) };
    let pacote = r.pacote;
    if (nova || sempre || !r.pacote.pub || JSON.stringify(cofre) !== JSON.stringify(velho)) {
      pacote = await Cofre.fechar(cofre, nova || c, r.pacote.v, r.pacote.pub);
      if (!await Cofre.gravar(pacote, r.sha, acesso)) { await new Promise(f => setTimeout(f, 400 * (i + 1))); continue; }
    }
    if (nova) { c = nova; por('c', c); }
    receber(pacote, cofre, r.caixa);
    for (const id in m) if (mud[id] === m[id]) delete mud[id];
    por('mud', mud); return;
  }
  throw new Error('rede');
}
async function enviar() {
  if (!acesso || !c || !Object.keys(mud).length) return;
  if (enviando) { denovo = true; return; }
  enviando = true; erroEnvio = ''; estado();
  try { await gravar(); } catch (e) { if (e.message === 'senha') trancar('A senha da equipe mudou. Entre com a nova.'); else erroEnvio = texto(e); }
  enviando = false; tudo();
  if (denovo) { denovo = false; if (!erroEnvio) enviar(); }
}
async function atualizar() {
  if (!c || enviando) return;
  try {
    const r = await Cofre.buscar(acesso).catch(e => { if (e.message === 'acesso') return Cofre.buscar(''); throw e; });
    if (!r || !c || enviando || r.pacote.v < versao || r.caixa.length < caixa.length) return;
    // aparelho que edita cria a chave pública se a lista for de antes da caixa de entrada
    if (acesso && !r.pacote.pub) { enviando = true; try { await gravar(); } catch (e) {} enviando = false; tudo(); return; }
    if (r.pacote.v === versao && r.caixa.length === caixa.length) return;
    receber(r.pacote, await abrirTudo(r, c), r.caixa); tudo();
  } catch (e) { if (e.message === 'senha') trancar('A senha da equipe mudou. Entre com a nova.'); }
}
function estado() {
  const n = Object.keys(mud).length;
  $('muda-txt').textContent = erroEnvio ? `${erroEnvio} ${soma(n, 'alteração guardada', 'alterações guardadas')} neste aparelho.` : n ? 'Salvando para todos…' : 'Tudo salvo. A equipe já vê esta lista.';
  $('enviar').hidden = $('desfazer-tudo').hidden = !erroEnvio;
}
function avisar(msg, volta) {
  $('aviso').hidden = false; $('aviso').firstChild.textContent = msg;
  $('aviso').lastChild.hidden = !volta; desfaz = volta;
  clearTimeout(tempo); tempo = setTimeout(() => $('aviso').hidden = true, 7000);
}

// destaca os termos pesquisados sem perder acentos
function destaque(nome, termos) {
  const cs = [...nome], sem = cs.map(c => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()[0] || ' ').join('');
  const on = new Set();
  for (const t of termos) for (let i = sem.indexOf(t); i >= 0; i = sem.indexOf(t, i + 1)) for (let k = 0; k < t.length; k++) on.add(i + k);
  return cs.map((c, i) => on.has(i) ? `<mark>${esc(c)}</mark>` : esc(c)).join('').replace(/<\/mark><mark>/g, '');
}
function desenhar() {
  const ps = produtos(), termos = L.limpa($('q').value).split(' ').filter(Boolean), ed = aba === 'editar' && !!acesso;
  const cs = categorias(ps); if (cat && !cs.includes(cat)) cat = '';
  const achou = ps.filter(p => { const t = L.limpa(p.nome + ' ' + p.cat); return termos.every(x => t.includes(x)); });
  const vis = achou.filter(p => !cat || p.cat === cat);
  $('limpar').hidden = !$('q').value;
  $('cats').innerHTML = ['', ...cs].map(c => {
    const n = c ? achou.filter(p => p.cat === c).length : achou.length;
    return c && !n && c !== cat ? '' : `<button type="button" data-c="${esc(c)}" aria-pressed="${c === cat}">${esc(c || 'Todos')}<small>${n}</small></button>`;
  }).join('');
  $('info').textContent = vis.length ? (termos.length ? soma(vis.length, 'produto encontrado', 'produtos encontrados') : soma(vis.length, 'produto', 'produtos')) : '';
  $('lista').className = ed ? 'ed' : '';
  $('lista').innerHTML = cs.map(c => {
    const v = vis.filter(p => p.cat === c).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
    return v.length ? `<section class="cat"><h2>${esc(c)}</h2><ul>${v.map(p => `<li><span class="nome">${destaque(p.nome, termos)}${p.novo ? '<span class="tag">Novo</span>' : ''}${p.confirmar ? '<span class="tag conf">A confirmar</span>' : ''}</span><span class="preco">${p.qtd ? `<small>${+p.qtd} por</small>` : ''}${L.reais(+p.preco)}</span>${ed ? `<span class="acoes"><button type="button" data-ed="${esc(p.id)}" aria-label="Editar ${esc(p.nome)}">Editar</button><button type="button" class="excluir" data-ex="${esc(p.id)}" aria-label="Excluir ${esc(p.nome)}">Excluir</button></span>` : ''}</li>`).join('')}</ul></section>` : '';
  }).join('') || (!ps.length ? '<div class="vazio"><h2>A lista ainda está vazia</h2><p>Os produtos aparecem aqui assim que forem adicionados.</p></div>' : '') || `<div class="vazio"><h2>Nenhum produto encontrado</h2><p>Tente outra palavra ou só o começo do nome.</p><button type="button" class="cheio" data-tudo>Ver todos os produtos</button></div>`;
}
function tudo() {
  if (!c) return;
  const ed = aba === 'editar', pode = ed && !!acesso;
  for (const a of ['produtos', 'editar']) $('aba-' + a).setAttribute('aria-selected', a === aba);
  $('editor').hidden = !pode; $('ajustes').hidden = !pode; $('acesso').hidden = !ed || pode; estado();
  const ops = categorias(produtos()).map(c => `<option>${esc(c)}</option>`).join('');
  for (const i of ['cat', 'lote-cat']) { const v = $(i).value; $(i).innerHTML = (ops || '<option>Mercearia</option>') + (i === 'cat' ? '<option value="+">Nova categoria…</option>' : ''); if (v) $(i).value = v; if (!$(i).value) $(i).selectedIndex = 0; }
  $('nova-l').hidden = $('cat').value !== '+';
  desenhar(); previa();
}
function irPara(a) { aba = a; if (location.hash.slice(1) !== a) history.replaceState(null, '', '#' + a); tudo(); }

function limparForm() {
  editando = null; $('nome').value = $('preco').value = $('nova').value = ''; $('qtd').value = 1; $('novo').checked = $('conf').checked = false;
  $('f1-t').textContent = 'Adicionar produto'; $('salvar').textContent = 'Adicionar'; $('cancelar').hidden = true; $('e1').hidden = true;
}
function editar(id) {
  const p = produtos().find(x => x.id === id); if (!p) return;
  limparForm(); editando = id;
  $('nome').value = p.nome; $('preco').value = L.reais(p.preco).slice(3); $('qtd').value = p.qtd || 1; $('cat').value = p.cat; $('nova-l').hidden = true;
  $('novo').checked = !!p.novo; $('conf').checked = !!p.confirmar;
  $('f1-t').textContent = 'Editar produto'; $('salvar').textContent = 'Salvar'; $('cancelar').hidden = false;
  const y = $('f1').getBoundingClientRect().top + scrollY - 120;
  scrollTo(0, Math.max(0, y)); $('preco').focus({ preventScroll: true }); $('preco').select();
}
$('f1').onsubmit = e => {
  e.preventDefault();
  const nome = $('nome').value.trim(), id = L.id(nome), preco = L.preco($('preco').value), qtd = +$('qtd').value;
  let c = $('cat').value; if (c === '+') c = $('nova').value.trim();
  const ps = produtos(), igual = ps.find(p => p.id === id && p.id !== editando);
  const erro = !id ? ['nome', 'Escreva o nome do produto.'] : igual ? ['nome', `“${igual.nome}” já está na lista. Use Editar para mudar o preço.`]
    : !preco ? ['preco', 'Escreva o preço assim: 6,75'] : !(Number.isInteger(qtd) && qtd > 0) ? ['qtd', 'A quantidade precisa ser 1 ou mais.'] : !c ? ['nova', 'Escreva o nome da nova categoria.'] : null;
  $('e1').hidden = !erro;
  if (erro) { $('e1').textContent = erro[1]; $(erro[0]).focus(); return; }
  c = ps.map(p => p.cat).find(x => L.limpa(x) === L.limpa(c)) || c;
  const p = { id, nome, cat: c, preco }; if (qtd > 1) p.qtd = qtd; if ($('novo').checked) p.novo = true; if ($('conf').checked) p.confirmar = true;
  const velho = editando, m = { [id]: p }; if (velho && velho !== id) m[velho] = null;
  limparForm(); aplicar(m, `${nome} ${velho ? 'atualizado' : 'adicionado'}`); $('cat').value = c; $('nova-l').hidden = true;
  if (!velho) $('nome').focus({ preventScroll: true });
};
$('cancelar').onclick = limparForm;
$('cat').onchange = () => { $('nova-l').hidden = $('cat').value !== '+'; if ($('cat').value === '+') $('nova').focus(); };

function lerLote() {
  const r = L.ler($('lote').value, $('lote-cat').value), ps = produtos(), m = {}; let novos = 0, muda = 0;
  for (const p of r.itens) {
    const ja = ps.find(x => x.id === p.id);
    p.cat = ps.map(x => x.cat).find(c => L.limpa(c) === L.limpa(p.cat)) || p.cat;
    // só muda a categoria de quem já existe se a lista tiver dito a categoria
    if (ja && p.cat === $('lote-cat').value) p.cat = ja.cat;
    if (!m[p.id]) ja ? muda++ : novos++;
    m[p.id] = p;
  }
  return { m, novos, muda, erros: r.erros };
}
function previa() {
  const r = lerLote(), t = [];
  if (r.novos) t.push(soma(r.novos, 'produto novo', 'produtos novos'));
  if (r.muda) t.push(soma(r.muda, 'já existente, será atualizado', 'já existentes, serão atualizados'));
  if (r.erros.length) t.push(`sem preço, ${r.erros.length === 1 ? 'fica' : 'ficam'} de fora: ${r.erros.slice(0, 4).join('; ')}${r.erros.length > 4 ? '…' : ''}`);
  $('previa').textContent = t.length ? t.join('. ') + '.' : 'Cole a lista para ver o que será adicionado.';
  $('lote-ok').disabled = !(r.novos + r.muda);
}
$('lote').oninput = $('lote-cat').onchange = previa;
$('f2').onsubmit = e => {
  e.preventDefault(); const r = lerLote(); if (!(r.novos + r.muda)) return;
  $('lote').value = r.erros.join('\n');
  aplicar(r.m, `${soma(r.novos, 'adicionado', 'adicionados')}, ${soma(r.muda, 'atualizado', 'atualizados')}`);
};

$('copiar').onclick = async () => {
  const ps = produtos(), txt = categorias(ps).map(x => `**${x.toLocaleUpperCase('pt-BR')}**\n${ps.filter(p => p.cat === x).map(L.linha).join('\n')}`).join('\n\n');
  try { await navigator.clipboard.writeText(txt); avisar('Lista copiada'); } catch (e) { avisar('Não foi possível copiar'); }
};
$('enviar').onclick = enviar;
$('desfazer-tudo').onclick = () => { mud = {}; erroEnvio = ''; por('mud', mud); limparForm(); tudo(); avisar('Alterações descartadas'); };

// ---- entrada, primeira configuração, chave e senha ----
function erro(id, msg) { $(id).hidden = !msg; $(id).textContent = msg || ''; return !!msg; }
function tela(qual) {
  document.body.classList.toggle('trancado', !!qual); $('entrada').hidden = !qual;
  for (const i of ['carregando', 'f-senha', 'f-criar']) $(i).hidden = i !== qual;
}
function trancar(msg) { c = null; base = []; versao = 0; caixa = []; por('c'); por('copia'); por('copia2'); $('lista').textContent = ''; tela('f-senha'); erro('e-senha', msg); }
async function ocupado(form, faz, ondeErro) {
  const b = form.querySelector('button.cheio'); if (b.disabled) return;
  const t = b.textContent; b.disabled = true; b.textContent = 'Aguarde…'; erro(ondeErro);
  try { await faz(); } catch (e) { erro(ondeErro, e.aviso || texto(e)); }
  b.disabled = false; b.textContent = t;
}
const parar = msg => { const e = new Error('aviso'); e.aviso = msg; throw e; };
function conferir(a, b) {
  if ([...$(a).value.trim()].length < 14) parar('A senha precisa ter 14 letras ou mais.');
  if ($(a).value.trim() !== $(b).value.trim()) parar('As duas senhas não estão iguais.');
}
async function chaveNova(senha) { const sal = Cofre.novoSal(); return { sal, chave: await Cofre.derivar(senha, sal) }; }
function abrirSite() { tela(''); tudo(); if (Object.keys(mud).length) enviar(); }

$('f-senha').onsubmit = e => { e.preventDefault(); ocupado(e.target, async () => {
  const r = await Cofre.buscar(''); if (!r) return tela('f-criar');
  const k = { sal: r.pacote.sal, chave: await Cofre.derivar($('senha').value, r.pacote.sal) };
  const cofre = await abrirTudo(r, k);
  c = k; por('c', c); receber(r.pacote, cofre, r.caixa); $('senha').value = ''; abrirSite();
}, 'e-senha'); };
$('lista1').oninput = () => { const r = L.ler($('lista1').value, 'Mercearia');
  $('lista1-n').textContent = $('lista1').value.trim() ? soma(r.itens.length, 'produto lido', 'produtos lidos') + (r.erros.length ? `. Sem preço, ficam de fora: ${r.erros.slice(0, 4).join('; ')}` : '') + '.' : ''; };
$('f-criar').onsubmit = e => { e.preventDefault(); ocupado(e.target, async () => {
  conferir('s1', 's2'); const k = $('k1').value.trim(); if (!k) parar('Cole a chave de acesso do GitHub.');
  const lista = juntar([], Object.fromEntries(L.ler($('lista1').value, 'Mercearia').itens.map(p => [p.id, p])));
  if (await Cofre.buscar(k, true)) { tela('f-senha'); return; }
  const nova = await chaveNova($('s1').value), cofre = { lista, feitos: [], priv: '' }, pacote = await Cofre.fechar(cofre, nova);
  if (!await Cofre.gravar(pacote, null, k)) throw new Error('rede');
  c = nova; acesso = k; por('c', c); por('acesso', acesso); receber(pacote, cofre, []);
  for (const i of ['s1', 's2', 'k1', 'lista1']) $(i).value = '';
  abrirSite(); avisar(lista.length ? `Tabela criada com ${soma(lista.length, 'produto', 'produtos')}` : 'Tabela criada. Avise o Claude para colocar os produtos.'); atualizar();
}, 'e-criar'); };
$('acesso').onsubmit = e => { e.preventDefault(); ocupado(e.target, async () => {
  const antes = acesso; acesso = $('k2').value.trim(); if (!acesso) parar('Cole a chave de acesso.');
  enviando = true;
  try { await gravar(null, true); } catch (x) { acesso = antes; throw x; } finally { enviando = false; }
  por('acesso', acesso); $('k2').value = ''; tudo(); avisar('Edição liberada neste aparelho');
}, 'e-acesso'); };
$('f-troca').onsubmit = e => { e.preventDefault(); ocupado(e.target, async () => {
  conferir('n1', 'n2'); if (enviando) parar('Espere terminar de salvar.');
  enviando = true; try { await gravar(await chaveNova($('n1').value)); } finally { enviando = false; }
  $('n1').value = $('n2').value = ''; tudo(); avisar('Senha trocada');
}, 'e-troca'); };
$('sair').onclick = () => {
  if (Object.keys(mud).length) return avisar('Ainda há alterações para salvar');
  acesso = ''; por('acesso'); por('mud'); limparForm(); irPara('produtos'); trancar();
};
$('aviso').lastChild.onclick = () => { $('aviso').hidden = true; desfaz && desfaz(); };

$('aba-produtos').onclick = () => irPara('produtos'); $('aba-editar').onclick = () => irPara('editar');
addEventListener('hashchange', () => irPara(location.hash === '#editar' ? 'editar' : 'produtos'));
$('q').oninput = () => { cat = ''; desenhar(); subir(); };
$('q').onkeydown = e => { if (e.key === 'Enter') $('q').blur(); if (e.key === 'Escape') { $('q').value = ''; desenhar(); } };
$('limpar').onclick = () => { $('q').value = ''; desenhar(); $('q').focus(); };
addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('q').focus(); } });
// leva o começo da lista para baixo da barra fixa quando já se rolou a página
function subir() {
  const alvo = aba === 'editar' ? $('info') : $('painel');
  const y = alvo.getBoundingClientRect().top + scrollY - (innerWidth < 900 && aba !== 'editar' ? 190 : 120);
  if (scrollY > y || aba === 'editar') scrollTo(0, Math.max(0, y));
}
$('cats').onclick = e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c; const x = $('cats').scrollLeft; desenhar(); $('cats').scrollLeft = x; subir(); };
$('lista').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ed) editar(b.dataset.ed);
  else if (b.dataset.ex) { const p = produtos().find(x => x.id === b.dataset.ex); if (editando === p.id) limparForm(); aplicar({ [p.id]: null }, `${p.nome} excluído`); }
  else { $('q').value = ''; cat = ''; desenhar(); }
};

document.addEventListener('visibilitychange', () => { if (!document.hidden) { atualizar(); enviar(); } });
addEventListener('online', () => { atualizar(); enviar(); });
setInterval(() => { if (!document.hidden) atualizar(); }, 180000);

(async () => {
  aba = location.hash === '#editar' ? 'editar' : 'produtos';
  c = ler('c', null); acesso = ler('acesso', ''); mud = ler('mud', {});
  const copia = ler('copia2', null);
  if (c && copia) try { receber(copia.pacote, await abrirTudo(copia, c), copia.caixa); abrirSite(); atualizar(); return; } catch (e) {}
  c = null; tela('carregando');
  try { tela(await Cofre.buscar('') ? 'f-senha' : 'f-criar'); }
  catch (e) { $('carregando').textContent = texto(e) + ' Depois abra a página de novo.'; }
})();
}
