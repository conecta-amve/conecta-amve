import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";


export const size = { width: 512, height: 512 };
export const contentType = "image/png";

// Ícone do app: o "n" colorido do logo oficial sobre fundo claro, para destacar na tela do celular.
export default async function Icon() {
  const svg = await readFile(join(process.cwd(), "public", "marca.svg"));
  const src = `data:image/svg+xml;base64,${svg.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F2F2F2",
        }}
      >
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <img src={src} width={340} height={340} />
      </div>
    ),
    size,
  );
}
