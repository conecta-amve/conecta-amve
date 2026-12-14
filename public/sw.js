// Service worker do Conecta AMVE: só recebe push e abre o app no lugar certo.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (evento) => evento.waitUntil(self.clients.claim()));

self.addEventListener("push", (evento) => {
  let dados = {};
  try {
    dados = evento.data ? evento.data.json() : {};
  } catch {
    dados = { titulo: "Conecta AMVE", texto: evento.data ? evento.data.text() : "" };
  }
  evento.waitUntil(
    self.registration.showNotification(dados.titulo || "Conecta AMVE", {
      body: dados.texto || "",
      icon: "/icone-192.png",
      badge: "/icone-192.png",
      tag: dados.tag,
      data: { link: dados.link || "/alertas" },
    }),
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
