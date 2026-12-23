// Criptografia da lista e conversa com o GitHub.
// dados.json (ramo "dados") guarda { v, sal, iv, cifra, pub }: sem a senha da equipe não dá para ler.
// Dentro da cifra: { lista, feitos, priv }. Com "pub" qualquer um FECHA um recado; só quem tem a senha (e priv) abre.
// caixa.json (mesmo ramo) guarda recados [{ id, k, iv, cifra }] com produtos a juntar, e só cresce.
const Cofre = {
  REPO: 'ronanmartins22-eng/comercial-bom-jesus', RAMO: 'dados', ARQ: 'dados.json', CAIXA: 'caixa.json', VOLTAS: 600000,
  b64: b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); },
  bytes: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
  novoSal: () => Cofre.b64(crypto.getRandomValues(new Uint8Array(16))),
  // senha + sal -> chave AES em base64
  async derivar(senha, sal) {
    const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha.normalize('NFC').trim()), 'PBKDF2', false, ['deriveBits']);
    return Cofre.b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Cofre.bytes(sal), iterations: Cofre.VOLTAS }, m, 256));
  },
  aes: c => crypto.subtle.importKey('raw', Cofre.bytes(c.chave), 'AES-GCM', false, ['encrypt', 'decrypt']),
  async cifrar(obj, chave) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv: Cofre.b64(iv), cifra: Cofre.b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await Cofre.aes({ chave }), new TextEncoder().encode(JSON.stringify(obj)))) };
  },
  async decifrar(p, chave) {
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Cofre.bytes(p.iv) }, await Cofre.aes({ chave }), Cofre.bytes(p.cifra))));
  },
  RSA: { name: 'RSA-OAEP', hash: 'SHA-256' },
  async fechar(cofre, c, vAnterior, pub) {
    if (!cofre.priv || !pub) {
      const par = await crypto.subtle.generateKey({ ...Cofre.RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
      pub = Cofre.b64(await crypto.subtle.exportKey('spki', par.publicKey));
      cofre = { ...cofre, priv: Cofre.b64(await crypto.subtle.exportKey('pkcs8', par.privateKey)) };
    }
    return { v: Math.max(Date.now(), (vAnterior || 0) + 1), sal: c.sal, ...await Cofre.cifrar(cofre, c.chave), pub };
  },
  // itens = [produto | { id, excluir: true }]; cat vazia = manter a que já existe
  async recado(itens, pub) {
    const chave = crypto.getRandomValues(new Uint8Array(32)), k = await crypto.subtle.importKey('spki', Cofre.bytes(pub), Cofre.RSA, false, ['encrypt']);
    return { id: Cofre.novoSal(), k: Cofre.b64(await crypto.subtle.encrypt(Cofre.RSA, k, chave)), ...await Cofre.cifrar(itens, Cofre.b64(chave)) };
  },
  // junta ao cofre os recados que ainda não entraram
  async juntarCaixa(cofre, caixa) {
    const falta = caixa.filter(x => !cofre.feitos.includes(x.id)); if (!falta.length || !cofre.priv) return cofre;
    const k = await crypto.subtle.importKey('pkcs8', Cofre.bytes(cofre.priv), Cofre.RSA, false, ['decrypt']);
    const m = new Map(cofre.lista.map(p => [p.id, p])), feitos = [...cofre.feitos], limpa = t => Lista.limpa(t);
    for (const x of falta) {
      let itens; try { itens = await Cofre.decifrar(x, Cofre.b64(await crypto.subtle.decrypt(Cofre.RSA, k, Cofre.bytes(x.k)))); } catch (e) { continue; }
      for (const p of itens) {
        if (p.excluir) { m.delete(p.id); continue; }
        const cat = p.cat ? [...m.values()].map(q => q.cat).find(q => limpa(q) === limpa(p.cat)) || p.cat : m.get(p.id)?.cat || 'Outros';
        m.set(p.id, { ...p, cat });
      }
      feitos.push(x.id);
    }
    return { ...cofre, lista: [...m.values()], feitos };
  },
  // lança erro se a chave não for a certa
  async abrir(p, c) {
    if (p.sal !== c.sal) throw new Error('senha');
    let t; try { t = await Cofre.decifrar(p, c.chave); } catch (e) { throw new Error('senha'); }
    return Array.isArray(t) ? { lista: t, feitos: [], priv: '' } : t;
  },
  url: arq => `https://api.github.com/repos/${Cofre.REPO}/contents/${arq}`,
  // { json, sha } ou null se o arquivo não existe
  async baixar(arq, acesso, soApi) {
    try {
      const r = await fetch(`${Cofre.url(arq)}?ref=${Cofre.RAMO}`, { cache: 'no-store', headers: acesso ? { Authorization: 'Bearer ' + acesso } : {} });
      if (r.status === 404) return null;
      if (r.status === 401) throw new Error('acesso');
      if (!r.ok) throw new Error('rede');
      const j = await r.json();
      return { json: JSON.parse(atob(j.content.replace(/\s/g, ''))), sha: j.sha };
    } catch (e) {
      if (soApi) throw e.message === 'acesso' ? e : new Error('rede');
      // reserva para quando o GitHub limita consultas sem chave (pode atrasar uns 5 minutos)
      let r; try { r = await fetch(`https://raw.githubusercontent.com/${Cofre.REPO}/${Cofre.RAMO}/${arq}`, { cache: 'no-store' }); } catch (x) { throw new Error('rede'); }
      if (r.status === 404 && arq === Cofre.CAIXA) return null;
      if (!r.ok) throw new Error('rede');
      return { json: await r.json(), sha: null };
    }
  },
  // { pacote, sha, caixa } ou null se a lista ainda não foi criada
  async buscar(acesso, soApi) {
    const [d, x] = await Promise.all([Cofre.baixar(Cofre.ARQ, acesso, soApi), Cofre.baixar(Cofre.CAIXA, acesso, soApi)]);
    return d && { pacote: d.json, sha: d.sha, caixa: x ? x.json : [] };
  },
  // true se gravou, false se alguém gravou antes (é só buscar de novo)
  async gravar(pacote, sha, acesso) {
    let r;
    try {
      r = await fetch(Cofre.url(Cofre.ARQ), { method: 'PUT', headers: { Authorization: 'Bearer ' + acesso, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Atualiza a lista', branch: Cofre.RAMO, content: btoa(JSON.stringify(pacote)), ...(sha ? { sha } : {}) }) });
    } catch (e) { throw new Error('rede'); }
    if (r.status === 409 || r.status === 422) return false;
    if ([401, 403, 404].includes(r.status)) throw new Error('acesso');
    if (!r.ok) throw new Error('rede');
    return true;
  },
};
if (typeof module !== 'undefined') { module.exports = Cofre; globalThis.Lista = require('./lista.js'); }
