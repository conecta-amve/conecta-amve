import { ImageResponse } from "next/og";

import { marca } from "@/config/marca";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

// Ícone provisório até chegar a arte oficial: "c" branco sobre roxo.
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: marca.cores.primaria,
          color: "white",
          fontSize: 320,
          fontWeight: 800,
        }}
      >
        c
      </div>
    ),
    size,
  );
}
