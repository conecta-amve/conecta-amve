// Service worker do Conecta AMVE: só recebe push e abre o app no lugar certo.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (evento) => evento.waitUntil(self.clients.claim()));

// Número no ícone do app. Com o app aberto, components/nao-lidos.tsx grava o total de
// alertas não lidos; com ele fechado, cada push soma 1. Os nomes se repetem nos dois arquivos.
const CACHE_CONTADOR = "contador-avisos";
const CHAVE_CONTADOR = "/contador-avisos";
// Um aviso de cada vez, para dois que chegam juntos não contarem como um.
let fila = Promise.resolve();

function contarAviso() {
  fila = fila
    .then(async () => {
      if (!self.navigator.setAppBadge) return;
      const cache = await caches.open(CACHE_CONTADOR);
      const guardado = await cache.match(CHAVE_CONTADOR);
      const total = (guardado ? Number(await guardado.text()) || 0 : 0) + 1;
      await cache.put(CHAVE_CONTADOR, new Response(String(total)));
      await self.navigator.setAppBadge(total);
    })
    // O número é um extra: se falhar, o aviso aparece do mesmo jeito.
    .catch(() => {});
  return fila;
}

self.addEventListener("push", (evento) => {
  let dados = {};
  try {
    dados = evento.data ? evento.data.json() : {};
  } catch {
    dados = { titulo: "Conecta AMVE", texto: evento.data ? evento.data.text() : "" };
  }
  evento.waitUntil(
    Promise.all([
      contarAviso(),
      self.registration.showNotification(dados.titulo || "Conecta AMVE", {
        body: dados.texto || "",
        icon: "/icone-192.png",
        badge: "/icone-192.png",
        tag: dados.tag,
        data: { link: dados.link || "/alertas" },
      }),
    ]),
  );
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const link = new URL(evento.notification.data?.link || "/alertas", self.location.origin).href;
  evento.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const janela of janelas) {
        if (new URL(janela.url).origin === self.location.origin && "navigate" in janela) {
          await janela.focus();
          return janela.navigate(link);
        }
      }
      return self.clients.openWindow(link);
    })(),
  );
});
