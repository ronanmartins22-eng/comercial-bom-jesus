// Lê e grava a lista no GitHub: dados.json = { v, lista }, no ramo "dados".
const Git = {
  REPO: 'ronanmartins22-eng/comercial-bom-jesus', RAMO: 'dados', ARQ: 'dados.json',
  url: () => `https://api.github.com/repos/${Git.REPO}/contents/${Git.ARQ}`,
  // { v, lista, sha }. Sem chave, se o GitHub limitar as consultas, usa a reserva (pode atrasar uns 5 minutos).
  async buscar(acesso, soApi) {
    try {
      const r = await fetch(`${Git.url()}?ref=${Git.RAMO}`, { cache: 'no-store', headers: acesso ? { Authorization: 'Bearer ' + acesso } : {} });
      if (r.status === 401) throw new Error('acesso');
      if (!r.ok) throw new Error('rede');
      const j = await r.json(), b = Uint8Array.from(atob(j.content.replace(/\s/g, '')), c => c.charCodeAt(0));
      return { ...JSON.parse(new TextDecoder().decode(b)), sha: j.sha };
    } catch (e) {
      if (soApi) throw e.message === 'acesso' ? e : new Error('rede');
      try {
        const r = await fetch(`https://raw.githubusercontent.com/${Git.REPO}/${Git.RAMO}/${Git.ARQ}`, { cache: 'no-store' });
        if (r.ok) return await r.json();
      } catch (x) {}
      throw new Error('rede');
    }
  },
  // true se gravou, false se alguém gravou antes (é só buscar de novo)
  async gravar(dados, sha, acesso) {
    let s = ''; for (const x of new TextEncoder().encode(JSON.stringify(dados, null, 1))) s += String.fromCharCode(x);
    let r;
    try {
      r = await fetch(Git.url(), { method: 'PUT', headers: { Authorization: 'Bearer ' + acesso, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Atualiza a lista', branch: Git.RAMO, content: btoa(s), sha }) });
    } catch (e) { throw new Error('rede'); }
    if (r.status === 409 || r.status === 422) return false;
    if ([401, 403, 404].includes(r.status)) throw new Error('acesso');
    if (!r.ok) throw new Error('rede');
    return true;
  },
};
