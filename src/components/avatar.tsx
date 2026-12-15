/* eslint-disable @next/next/no-img-element -- foto pequena do Storage, já redimensionada no envio. */
import { iniciais } from "@/lib/iniciais";

/** Bola cinza do canvas. Mostra a foto do perfil ou, sem foto, as iniciais. */
export function Avatar({ nome, foto, tamanho }: { nome: string; foto?: string | null; tamanho: "p" | "m" | "g" }) {
  const classe = tamanho === "g" ? "size-28 text-3xl" : tamanho === "m" ? "size-10 text-xs" : "size-[46px] text-sm";
  if (foto) {
    return <img src={foto} alt="" className={`shrink-0 rounded-full bg-cinza object-cover ${classe}`} />;
  }
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-cinza font-semibold text-[#4A4F57] ${classe}`}
    >
      {iniciais(nome)}
    </span>
  );
}
