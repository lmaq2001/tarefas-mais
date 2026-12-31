// Faz o app abrir sem internet. Com internet, usa sempre a versão mais nova. Nunca guarda nada do Google.
const CAIXA = "tplus-web-beta3";
const ARQUIVOS = ["./", "privacidade.html", "manifest.webmanifest", "css/estilo.css",
  "icones/avatares.png", "icones/cheio-180.png", "icones/cheio-512.png", "icones/logo-192.png", "icones/logo-32.png",
  ...["app", "calculos", "configuracoes", "dados", "datas", "google", "sincronia", "tela_alerta", "tela_edicao", "tela_entrada", "tela_listas", "tela_painel", "tela_relatorios", "ui"].map((n) => `js/${n}.js`)];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CAIXA).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith("tplus-") && k !== CAIXA).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const caixa = await caches.open(CAIXA);
    try {
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(caixa.put(e.request, r.clone()));
      return r;
    } catch (erro) {
      const guardado = await caixa.match(e.request, { ignoreSearch: true }) || (e.request.mode === "navigate" && await caixa.match("./"));
      if (guardado) return guardado;
      throw erro;
    }
  })());
});
