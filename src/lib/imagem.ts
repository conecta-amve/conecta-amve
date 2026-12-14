/**
 * Recorta a imagem no centro na proporção pedida, reduz para largura x altura e converte
 * para WebP. Roda no navegador, antes do envio, para o arquivo ficar pequeno.
 */
export async function prepararImagem(arquivo: File, largura: number, altura: number): Promise<Blob> {
  const imagem = await createImageBitmap(arquivo);
  const proporcao = largura / altura;
  let w = imagem.width;
  let h = w / proporcao;
  if (h > imagem.height) {
    h = imagem.height;
    w = h * proporcao;
  }
  const tela = document.createElement("canvas");
  tela.width = largura;
  tela.height = altura;
  tela.getContext("2d")!.drawImage(imagem, (imagem.width - w) / 2, (imagem.height - h) / 2, w, h, 0, 0, largura, altura);
  return new Promise((ok, falha) => tela.toBlob((b) => (b ? ok(b) : falha(new Error("imagem"))), "image/webp", 0.85));
}
