"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { COOKIE_TEMA, lerTema } from "@/lib/tema";

/** Tema vale para este aparelho (guardado no navegador por um ano). */
export async function salvarTema(formData: FormData) {
  const tema = lerTema(String(formData.get("tema") ?? ""));
  (await cookies()).set(COOKIE_TEMA, tema, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}
