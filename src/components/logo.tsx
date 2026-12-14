/* eslint-disable @next/next/no-img-element -- SVG estático, não passa pelo otimizador de imagens. */

/** Logo oficial do Conecta AMVE (arte em public/logo.svg, proporção 360 x 139). */
export function Logo({ altura }: { altura: number }) {
  return <img src="/logo.svg" alt="Conecta AMVE" height={altura} width={Math.round((altura * 360) / 139)} />;
}
