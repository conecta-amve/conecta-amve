"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";

import { AjustarFoto } from "@/components/ajustar-foto";
import { Avatar } from "@/components/avatar";
import { BOTAO, CAMPO, ROTULO } from "@/components/estilos";
import { HELICES } from "@/lib/embaixadores";
import { IconeVoltar } from "@/components/icones";
import { criarClienteNavegador } from "@/lib/supabase/cliente";
import { salvarDados, salvarFoto, type ResultadoDados } from "./actions";

type Dados = {
  nome: string;
  foto: string | null;
  email: string;
  nascimento: string;
  instituicao: string;
  helice: string;
  cidade: string;
  telefone: string;
  instagram: string;
  linkedin: string;
};

export function FormularioDados({ usuario, dados }: { usuario: string; dados: Dados }) {
  const [r, acao, enviando] = useActionState<ResultadoDados, FormData>(salvarDados, {});
  const [foto, setFoto] = useState(dados.foto);
  const [estadoFoto, setEstadoFoto] = useState<{ enviando?: boolean; erro?: string }>({});
  const entrada = useRef<HTMLInputElement>(null);
  // Foto escolhida esperando o ajuste (arrastar e aproximar) antes de enviar.
  const [ajustando, setAjustando] = useState<File | null>(null);

  async function enviarFoto(blob: Blob) {
    setAjustando(null);
    setEstadoFoto({ enviando: true });
    try {
      const caminho = `${usuario}/foto-${Date.now()}.webp`;
      const { error } = await criarClienteNavegador().storage.from("avatares").upload(caminho, blob, { contentType: "image/webp" });
      if (error) throw error;
      const salvo = await salvarFoto(caminho);
      if (salvo.erro) throw new Error(salvo.erro);
      setFoto(URL.createObjectURL(blob));
      setEstadoFoto({});
    } catch {
      setEstadoFoto({ erro: "Não foi possível enviar a foto. Tente outra imagem." });
    }
  }

  return (
    <div className="px-5 pt-4 pb-6">
      <Link href="/perfil" className="-ml-1 flex h-11 items-center gap-1 text-sm text-mutado">
        <IconeVoltar className="size-5" /> Meu perfil
      </Link>
      <h1 className="px-2 text-xl font-semibold">Meus dados</h1>

      <div className="mt-5 flex flex-col items-center gap-3">
        <Avatar nome={dados.nome} foto={foto} tamanho="g" />
        <input
          ref={entrada}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Escolher foto"
          onChange={(e) => {
            const arquivo = e.target.files?.[0];
            if (arquivo) setAjustando(arquivo);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          disabled={estadoFoto.enviando}
          className="h-10 rounded-full border border-roxo-claro px-4 text-sm font-semibold text-roxo-claro disabled:opacity-60"
        >
          {estadoFoto.enviando ? "Enviando..." : foto ? "Trocar foto" : "Adicionar foto"}
        </button>
        {ajustando ? <AjustarFoto arquivo={ajustando} onCancelar={() => setAjustando(null)} onConfirmar={enviarFoto} /> : null}
        {estadoFoto.erro ? (
          <p role="alert" className="text-sm text-erro">
            {estadoFoto.erro}
          </p>
        ) : null}
      </div>

      <form action={acao} className="mt-6 flex flex-col gap-4 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
        <label className={ROTULO}>
          Nome completo
          <input name="nome" required defaultValue={dados.nome} autoComplete="name" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          E-mail
          <input value={dados.email} readOnly disabled className={`${CAMPO} opacity-70`} />
          <span className="mt-1 block text-xs font-normal text-mutado">É o seu login. Para mudar, fale com o Admin.</span>
        </label>
        <label className={ROTULO}>
          Data de nascimento
          <input name="nascimento" type="date" defaultValue={dados.nascimento} className={CAMPO} />
        </label>
        <label className={ROTULO}>
          Instituição
          <input name="instituicao" maxLength={120} defaultValue={dados.instituicao} autoComplete="organization" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          Hélice
          <select name="helice" defaultValue={dados.helice} className={CAMPO}>
            <option value="">Escolha</option>
            {HELICES.map(({ valor, rotulo }) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
        <label className={ROTULO}>
          Cidade
          <input name="cidade" maxLength={80} defaultValue={dados.cidade} autoComplete="address-level2" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          Telefone
          <input name="telefone" type="tel" maxLength={30} defaultValue={dados.telefone} autoComplete="tel" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          Instagram
          <input
            name="instagram"
            maxLength={200}
            defaultValue={dados.instagram}
            placeholder="@seuperfil"
            autoCapitalize="none"
            className={CAMPO}
          />
        </label>
        <label className={ROTULO}>
          LinkedIn
          <input
            name="linkedin"
            inputMode="url"
            maxLength={200}
            defaultValue={dados.linkedin}
            placeholder="https://linkedin.com/in/seuperfil"
            autoCapitalize="none"
            className={CAMPO}
          />
        </label>
        <p className="text-xs text-mutado">
          E-mail, telefone e data de nascimento só aparecem para quem está nos seus grupos e para o Admin.
        </p>
        <button type="submit" disabled={enviando} className={BOTAO}>
          {enviando ? "Salvando..." : "Salvar"}
        </button>
        {r.erro ? (
          <p role="alert" className="text-sm text-erro">
            {r.erro}
          </p>
        ) : null}
        {r.ok ? (
          <p role="status" className="text-sm text-roxo-claro">
            {r.ok}
          </p>
        ) : null}
      </form>
    </div>
  );
}
