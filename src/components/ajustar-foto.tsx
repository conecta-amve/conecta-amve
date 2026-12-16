"use client";

import { useEffect, useRef, useState } from "react";

const CAIXA = 280; // lado da área de recorte, em px de tela
const SAIDA = 512; // lado da foto salva, em px
const ZOOM_MAX = 4;

type Ponto = { x: number; y: number };

/**
 * Ajuste da foto antes de enviar: a pessoa arrasta para alinhar e aproxima com dois dedos,
 * com a barra ou com a rodinha do mouse. O círculo mostra como a foto vai aparecer.
 * Devolve um WebP quadrado de 512 px já recortado.
 */
export function AjustarFoto({
  arquivo,
  onCancelar,
  onConfirmar,
}: {
  arquivo: File;
  onCancelar: () => void;
  onConfirmar: (foto: Blob) => void;
}) {
  const [imagem, setImagem] = useState<{ bitmap: ImageBitmap; url: string } | null>(null);
  const [erro, setErro] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState<Ponto>({ x: 0, y: 0 });
  const [salvando, setSalvando] = useState(false);
  const toques = useRef(new Map<number, Ponto>());
  const pinca = useRef<{ distancia: number; zoom: number } | null>(null);

  useEffect(() => {
    let url = "";
    let ativo = true;
    createImageBitmap(arquivo)
      .then((bitmap) => {
        if (!ativo) return;
        url = URL.createObjectURL(arquivo);
        setImagem({ bitmap, url });
      })
      .catch(() => setErro(true));
    return () => {
      ativo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [arquivo]);

  const base = imagem ? CAIXA / Math.min(imagem.bitmap.width, imagem.bitmap.height) : 1;
  const escala = base * zoom;

  // A foto sempre cobre o círculo inteiro: não deixa arrastar para fora.
  function limitar(p: Ponto, z = zoom): Ponto {
    if (!imagem) return p;
    const s = base * z;
    const mx = Math.max(0, (imagem.bitmap.width * s - CAIXA) / 2);
    const my = Math.max(0, (imagem.bitmap.height * s - CAIXA) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  }

  function mudarZoom(z: number) {
    const novo = Math.min(ZOOM_MAX, Math.max(1, z));
    setZoom(novo);
    setPos((p) => limitar(p, novo));
  }

  function distancia() {
    const [a, b] = [...toques.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function aoTocar(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (toques.current.size === 2) pinca.current = { distancia: distancia(), zoom };
  }

  function aoMover(e: React.PointerEvent) {
    const antes = toques.current.get(e.pointerId);
    if (!antes) return;
    const agora = { x: e.clientX, y: e.clientY };
    toques.current.set(e.pointerId, agora);
    if (toques.current.size === 2 && pinca.current) {
      mudarZoom(pinca.current.zoom * (distancia() / pinca.current.distancia));
    } else if (toques.current.size === 1) {
      setPos((p) => limitar({ x: p.x + agora.x - antes.x, y: p.y + agora.y - antes.y }));
    }
  }

  function aoSoltar(e: React.PointerEvent) {
    toques.current.delete(e.pointerId);
    if (toques.current.size < 2) pinca.current = null;
  }

  async function confirmar() {
    if (!imagem) return;
    setSalvando(true);
    const lado = CAIXA / escala;
    const x = imagem.bitmap.width / 2 - pos.x / escala - lado / 2;
    const y = imagem.bitmap.height / 2 - pos.y / escala - lado / 2;
    const tela = document.createElement("canvas");
    tela.width = SAIDA;
    tela.height = SAIDA;
    const ctx = tela.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(imagem.bitmap, x, y, lado, lado, 0, 0, SAIDA, SAIDA);
    tela.toBlob(
      (blob) => {
        setSalvando(false);
        if (blob) onConfirmar(blob);
        else setErro(true);
      },
      "image/webp",
      0.85,
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ajustar foto"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-5 backdrop-blur-sm"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl bg-superficie p-5 ring-1 ring-borda">
        <h2 className="font-titulo text-base font-semibold">Ajustar foto</h2>
        <p className="-mt-2 text-center text-xs text-mutado">Arraste para alinhar. Aproxime com dois dedos ou com a barra.</p>

        <div
          className="relative cursor-grab touch-none overflow-hidden rounded-2xl bg-fundo select-none active:cursor-grabbing"
          style={{ width: CAIXA, height: CAIXA }}
          onPointerDown={aoTocar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
          onWheel={(e) => mudarZoom(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))}
        >
          {imagem ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imagem.url}
              alt=""
              draggable={false}
              className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
              style={{
                width: imagem.bitmap.width * escala,
                height: imagem.bitmap.height * escala,
                transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`,
              }}
            />
          ) : (
            <p className="flex h-full items-center justify-center text-sm text-mutado">
              {erro ? "Não foi possível abrir esta imagem." : "Carregando..."}
            </p>
          )}
          {/* Fora do círculo fica escurecido: é o que não aparece no avatar. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] ring-2 ring-white/70"
          />
        </div>

        <label className="flex w-full items-center gap-3 text-xs text-mutado">
          <span aria-hidden="true">−</span>
          <input
            type="range"
            min={1}
            max={ZOOM_MAX}
            step={0.01}
            value={zoom}
            onChange={(e) => mudarZoom(Number(e.target.value))}
            aria-label="Zoom"
            className="flex-1 accent-roxo-claro"
          />
          <span aria-hidden="true">+</span>
        </label>

        <div className="flex w-full gap-2">
          <button type="button" onClick={onCancelar} className="h-11 flex-1 rounded-xl border border-borda text-sm font-semibold">
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmar}
            disabled={!imagem || salvando}
            className="h-11 flex-1 rounded-xl bg-roxo text-sm font-semibold text-white disabled:opacity-60"
          >
            {salvando ? "Salvando..." : "Usar foto"}
          </button>
        </div>
      </div>
    </div>
  );
}
