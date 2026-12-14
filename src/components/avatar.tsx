import { iniciais } from "@/lib/sessao";

/** Bola cinza do canvas. Mostra as iniciais até existir foto no perfil. */
export function Avatar({ nome, tamanho }: { nome: string; tamanho: "p" | "g" }) {
  const classe = tamanho === "g" ? "size-28 text-3xl" : "size-[46px] text-sm";
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-cinza font-bold text-[#4A4F57] ${classe}`}
    >
      {iniciais(nome)}
    </span>
  );
}
