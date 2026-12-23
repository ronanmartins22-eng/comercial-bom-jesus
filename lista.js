// Lê e escreve listas de produtos em texto.
const Lista = {
  // "Açúcar Kg" -> "acucar kg" (para comparar e pesquisar sem acento)
  limpa: s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(),
  id: s => Lista.limpa(s).replace(/ /g, '-'),
  reais: n => 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
  // "4,75", "4.75", "R$ 1.234,50" -> número, ou null se não for preço
  preco(t) {
    let s = String(t).replace(/r\$|\s/gi, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^\d+(\.\d{1,2})?$/.test(s) && +s > 0 ? +s : null;
  },
  titulo: s => { s = s.trim().toLocaleLowerCase('pt-BR'); return s.charAt(0).toLocaleUpperCase('pt-BR') + s.slice(1); },
  // Texto -> { itens, erros }. Linha sem preço em MAIÚSCULAS ou **negrito** vira categoria.
  ler(texto, catInicial) {
    let cat = catInicial; const itens = [], erros = [];
    for (const bruta of texto.split(/\r?\n/)) {
      const negrito = /^\s*(\*\*|#)/.test(bruta);
      let l = bruta.replace(/[*#]+/g, '').replace(/^\s*[-–—•]\s*/, '').trim();
      if (!l) continue;
      const confirmar = /\(\s*confirmar\s*\)/i.test(l), novo = /\(\s*novo\s*\)/i.test(l);
      l = l.replace(/\(\s*(confirmar|novo)\s*\)/gi, '').trim();
      const m = l.match(/^(.+?)[\s:=–—-]+(?:(\d+)\s*(?:por|x)\s*)?(?:R\$\s*)?(\d[\d.]*(?:,\d{1,2})?)$/i);
      const temPreco = m && (/R\$/i.test(l) || /[.,]\d{2}$/.test(l) || /[–—:=-]\s*\d+$/.test(l));
      const preco = temPreco ? Lista.preco(m[3]) : null;
      if (preco) {
        const p = { id: Lista.id(m[1]), nome: m[1].trim(), cat, preco };
        if (+m[2] > 1) p.qtd = +m[2];
        if (novo) p.novo = true;
        if (confirmar) p.confirmar = true;
        itens.push(p);
      } else if (!/\d/.test(l) && (negrito || l === l.toLocaleUpperCase('pt-BR'))) cat = Lista.titulo(l);
      else erros.push(l);
    }
    return { itens, erros };
  },
  linha: p => `- ${p.nome} – ${p.qtd ? p.qtd + ' por ' : ''}${Lista.reais(p.preco)}${p.novo ? ' (novo)' : ''}${p.confirmar ? ' (confirmar)' : ''}`,
};
if (typeof module !== 'undefined') module.exports = Lista;
