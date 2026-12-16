"use client";

import { useEffect, useState } from "react";

import { removerPush, salvarPush } from "./actions";

type Estado = "carregando" | "sem-suporte" | "instalar" | "bloqueado" | "desligado" | "ligado";

function chaveEmBytes(base64: string) {
  const preenchido = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(preenchido), (c) => c.charCodeAt(0));
}

const ehIphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const instalado = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** Liga ou desliga as notificações neste aparelho. No iPhone, só funciona com o app na tela de início. */
export function AtivarPush() {
  const chave = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const [estado, setEstado] = useState<Estado>("carregando");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    (async () => {
      if (!chave) return setEstado("sem-suporte");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setEstado(ehIphone() && !instalado() ? "instalar" : "sem-suporte");
      }
      if (Notification.permission === "denied") return setEstado("bloqueado");
      const registro = await navigator.serviceWorker.register("/sw.js");
      const atual = await registro.pushManager.getSubscription();
      setEstado(atual ? "ligado" : "desligado");
      // Renova a assinatura no banco (pode ter mudado de pessoa neste aparelho).
      if (atual) {
        const json = atual.toJSON();
        await salvarPush({ endpoint: atual.endpoint, p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" });
      }
    })().catch(() => setEstado("sem-suporte"));
  }, [chave]);

  async function ligar() {
    if (!chave) return;
    setOcupado(true);
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") return setEstado(permissao === "denied" ? "bloqueado" : "desligado");
      const registro = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const assinatura = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(chave) });
      const json = assinatura.toJSON();
      const { ok } = await salvarPush({ endpoint: assinatura.endpoint, p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" });
      setEstado(ok ? "ligado" : "desligado");
    } catch {
      setEstado("desligado");
    } finally {
      setOcupado(false);
    }
  }

  async function desligar() {
    setOcupado(true);
    try {
      const registro = await navigator.serviceWorker.getRegistration("/sw.js");
      const assinatura = await registro?.pushManager.getSubscription();
      if (assinatura) {
        await removerPush(assinatura.endpoint);
        await assinatura.unsubscribe();
      }
      setEstado("desligado");
    } finally {
      setOcupado(false);
    }
  }

  if (estado === "carregando" || estado === "sem-suporte") return null;

  const textos: Record<Exclude<Estado, "carregando" | "sem-suporte">, string> = {
    instalar:
      "Para receber notificações no iPhone, adicione o app à tela de início (Compartilhar, Adicionar à Tela de Início) e abra por lá.",
    bloqueado: "As notificações estão bloqueadas neste aparelho. Libere nas configurações do navegador para receber avisos.",
    desligado: "Receba um aviso no celular quando chegar tarefa, mensagem, reunião ou evento novo.",
    ligado: "Notificações ligadas neste aparelho.",
  };

  return (
    <div
      className={`mt-4 flex items-center gap-3 rounded-2xl p-4 ${
        // Enquanto falta ligar, o aviso chama atenção em verde-limão; ligado, fica discreto.
        estado === "ligado" ? "bg-superficie ring-1 ring-borda" : "bg-[#A2C43A] text-[#0a0a0a] shadow-[0_8px_28px_rgba(162,196,58,0.35)]"
      }`}
    >
      <p className={`flex-1 text-sm ${estado === "ligado" ? "text-mutado" : "font-medium"}`}>{textos[estado]}</p>
      {estado === "desligado" ? (
        <button
          type="button"
          onClick={ligar}
          disabled={ocupado}
          className="h-10 shrink-0 rounded-xl bg-[#0a0a0a] px-4 text-sm font-semibold text-[#A2C43A] disabled:opacity-60"
        >
          Ativar
        </button>
      ) : null}
      {estado === "ligado" ? (
        <button
          type="button"
          onClick={desligar}
          disabled={ocupado}
          className="h-10 shrink-0 rounded-xl px-3 text-sm font-semibold text-mutado underline disabled:opacity-60"
        >
          Desligar
        </button>
      ) : null}
    </div>
  );
}
