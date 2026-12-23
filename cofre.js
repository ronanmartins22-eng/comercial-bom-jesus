// Criptografia da lista e conversa com o GitHub.
// dados.json (ramo "dados") guarda só { v, sal, iv, cifra }: sem a senha da equipe não dá para ler.
const Cofre = {
  REPO: 'ronanmartins22-eng/comercial-bom-jesus', RAMO: 'dados', ARQ: 'dados.json', VOLTAS: 600000,
  b64: b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); },
  bytes: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
  novoSal: () => Cofre.b64(crypto.getRandomValues(new Uint8Array(16))),
  // senha + sal -> chave AES em base64
  async derivar(senha, sal) {
    const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha.normalize('NFC').trim()), 'PBKDF2', false, ['deriveBits']);
    return Cofre.b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Cofre.bytes(sal), iterations: Cofre.VOLTAS }, m, 256));
  },
  aes: c => crypto.subtle.importKey('raw', Cofre.bytes(c.chave), 'AES-GCM', false, ['encrypt', 'decrypt']),
  async fechar(lista, c, vAnterior) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cifra = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await Cofre.aes(c), new TextEncoder().encode(JSON.stringify(lista)));
    return { v: Math.max(Date.now(), (vAnterior || 0) + 1), sal: c.sal, iv: Cofre.b64(iv), cifra: Cofre.b64(cifra) };
  },
  // lança erro se a chave não for a certa
  async abrir(p, c) {
    if (p.sal !== c.sal) throw new Error('senha');
    let t; try { t = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Cofre.bytes(p.iv) }, await Cofre.aes(c), Cofre.bytes(p.cifra)); } catch (e) { throw new Error('senha'); }
    return JSON.parse(new TextDecoder().decode(t));
  },
  url: () => `https://api.github.com/repos/${Cofre.REPO}/contents/${Cofre.ARQ}`,
  // { pacote, sha } ou null se a lista ainda não foi criada
  async buscar(acesso, soApi) {
    try {
      const r = await fetch(`${Cofre.url()}?ref=${Cofre.RAMO}`, { cache: 'no-store', headers: acesso ? { Authorization: 'Bearer ' + acesso } : {} });
      if (r.status === 404) return null;
      if (r.status === 401) throw new Error('acesso');
      if (!r.ok) throw new Error('rede');
      const j = await r.json();
      return { pacote: JSON.parse(atob(j.content.replace(/\s/g, ''))), sha: j.sha };
    } catch (e) {
      if (soApi) throw e.message === 'acesso' ? e : new Error('rede');
      // reserva para quando o GitHub limita consultas sem chave (pode atrasar uns 5 minutos)
      let r; try { r = await fetch(`https://raw.githubusercontent.com/${Cofre.REPO}/${Cofre.RAMO}/${Cofre.ARQ}`, { cache: 'no-store' }); } catch (x) { throw new Error('rede'); }
      if (!r.ok) throw new Error('rede');
      return { pacote: await r.json(), sha: null };
    }
  },
  // true se gravou, false se alguém gravou antes (é só buscar de novo)
  async gravar(pacote, sha, acesso) {
    let r;
    try {
      r = await fetch(Cofre.url(), { method: 'PUT', headers: { Authorization: 'Bearer ' + acesso, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Atualiza a lista', branch: Cofre.RAMO, content: btoa(JSON.stringify(pacote)), ...(sha ? { sha } : {}) }) });
    } catch (e) { throw new Error('rede'); }
    if (r.status === 409 || r.status === 422) return false;
    if ([401, 403, 404].includes(r.status)) throw new Error('acesso');
    if (!r.ok) throw new Error('rede');
    return true;
  },
};
