"use client";

import { useEffect, useState } from "react";

import { salvarPush } from "@/app/(app)/alertas/actions";

type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type JanelaComInstalar = Window & { __instalarApp?: EventoInstalar | null };

/** "Agora não" vale por 7 dias neste aparelho. */
const PAUSA_MS = 7 * 24 * 60 * 60 * 1000;
const CHAVE_INSTALAR = "aviso-instalar";
const CHAVE_PUSH = "aviso-notificacoes";

const pausado = (chave: string) => Number(localStorage.getItem(chave) ?? 0) > Date.now() - PAUSA_MS;
const pausar = (chave: string) => localStorage.setItem(chave, String(Date.now()));

const ehIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const ehAndroid = () => /android/i.test(navigator.userAgent);
const instalado = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

function chaveEmBytes(base64: string) {
  const preenchido = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(preenchido), (c) => c.charCodeAt(0));
}

type Instalar = "nada" | "botao" | "ios" | "android";

/**
 * Dois avisos no topo do Início, cada um some sozinho quando não faz mais sentido:
 * 1. Instalar o app na tela de início (botão no Android e no computador, passo a passo no iPhone).
 * 2. Ativar as notificações (no iPhone, só depois de instalado, porque antes o push não funciona).
 */
export function AvisosApp() {
  const chave = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const [instalar, setInstalar] = useState<Instalar>("nada");
  const [push, setPush] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (instalado() || pausado(CHAVE_INSTALAR)) return;
    const janela = window as JanelaComInstalar;
    const atualizar = () => setInstalar(janela.__instalarApp ? "botao" : ehIos() ? "ios" : ehAndroid() ? "android" : "nada");
    atualizar();
    window.addEventListener("instalar-app", atualizar);
    const aoInstalar = () => setInstalar("nada");
    window.addEventListener("appinstalled", aoInstalar);
    return () => {
      window.removeEventListener("instalar-app", atualizar);
      window.removeEventListener("appinstalled", aoInstalar);
    };
  }, []);

  useEffect(() => {
    (async () => {
      if (!chave || pausado(CHAVE_PUSH)) return;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
      if (Notification.permission === "denied") return;
      const registro = await navigator.serviceWorker.register("/sw.js");
      if (!(await registro.pushManager.getSubscription())) setPush(true);
    })().catch(() => undefined);
  }, [chave]);

  async function instalarAgora() {
    const evento = (window as JanelaComInstalar).__instalarApp;
    if (!evento) return;
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    (window as JanelaComInstalar).__instalarApp = null;
    if (outcome === "accepted") setInstalar("nada");
  }

  async function ativarPush() {
    if (!chave) return;
    setOcupado(true);
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") {
        setPush(false);
        return;
      }
      const registro = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const assinatura = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(chave) });
      const json = assinatura.toJSON();
      const { ok } = await salvarPush({ endpoint: assinatura.endpoint, p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" });
      if (ok) setPush(false);
    } catch {
      // Fica o aviso; dá para tentar de novo ou em Menu > Notificações.
    } finally {
      setOcupado(false);
    }
  }

  if (instalar === "nada" && !push) return null;

  return (
    <div className="flex flex-col gap-2.5 px-5 pt-[18px]">
      {instalar !== "nada" ? (
        <Aviso
          titulo="Instale o app neste aparelho"
          onFechar={() => {
            pausar(CHAVE_INSTALAR);
            setInstalar("nada");
          }}
        >
          {instalar === "botao" ? (
            <>
              <p>Abre direto da tela inicial, em tela cheia, como um aplicativo.</p>
              <button type="button" onClick={instalarAgora} className="mt-3 h-10 rounded-xl bg-roxo px-4 text-sm font-semibold text-white">
                Instalar o app
              </button>
            </>
          ) : instalar === "ios" ? (
            <ol className="list-decimal space-y-1 pl-4">
              <li>Abra este endereço no Safari.</li>
              <li>
                Toque em <strong className="text-texto">Compartilhar</strong> (o quadrado com a seta para cima).
              </li>
              <li>
                Escolha <strong className="text-texto">Adicionar à Tela de Início</strong> e toque em Adicionar.
              </li>
            </ol>
          ) : (
            <ol className="list-decimal space-y-1 pl-4">
              <li>Abra este endereço no Chrome.</li>
              <li>
                Toque no menu <strong className="text-texto">⋮</strong> no canto de cima.
              </li>
              <li>
                Escolha <strong className="text-texto">Instalar app</strong> ou{" "}
                <strong className="text-texto">Adicionar à tela inicial</strong>.
              </li>
            </ol>
          )}
        </Aviso>
      ) : null}

      {push ? (
        <Aviso
          titulo="Ative as notificações"
          onFechar={() => {
            pausar(CHAVE_PUSH);
            setPush(false);
          }}
        >
          <p>Receba um aviso quando chegar tarefa, mensagem, reunião ou evento novo.</p>
          <button
            type="button"
            onClick={ativarPush}
            disabled={ocupado}
            className="mt-3 h-10 rounded-xl bg-roxo px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {ocupado ? "Ativando..." : "Ativar notificações"}
          </button>
        </Aviso>
      ) : null}
    </div>
  );
}

function Aviso({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: React.ReactNode }) {
  return (
    <section className="relative rounded-[14px] border border-borda border-l-4 border-l-roxo-claro bg-superficie p-4 pr-11 text-sm text-mutado">
      <h2 className="mb-1.5 font-titulo text-sm font-semibold text-texto">{titulo}</h2>
      {children}
      <button
        type="button"
        onClick={onFechar}
        aria-label="Agora não"
        className="absolute top-2 right-2 flex size-9 items-center justify-center text-xl text-mutado"
      >
        ×
      </button>
    </section>
  );
}
