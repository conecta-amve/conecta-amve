/* eslint-disable @next/next/no-img-element -- SVG estático, não passa pelo otimizador de imagens. */

/** Logo oficial do Conecta AMVE (arte em public/logo.svg, proporção 360 x 139). */
export function Logo({ altura }: { altura: number }) {
  const largura = Math.round((altura * 360) / 139);
  // Duas versões: o CSS mostra a certa para o tema (texto claro no escuro, texto escuro no claro).
  return (
    <>
      <img src="/logo.svg" alt="Conecta AMVE" height={altura} width={largura} className="so-escuro" />
      <img src="/logo-claro.svg" alt="Conecta AMVE" height={altura} width={largura} className="so-claro" />
    </>
  );
}
