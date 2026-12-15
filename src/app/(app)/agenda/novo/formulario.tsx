"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { criarEvento, editarEvento, type ResultadoEvento } from "@/app/(app)/agenda/actions";
import { CATEGORIAS } from "@/lib/eventos";
import { ImagemEvento } from "./imagem-evento";

type Perfil = "admin" | "coordenador" | "embaixador";
type Item = { id: string; nome: string };

/** Evento já existente, para o modo de edição. */
export type EventoEditavel = {
  id: string;
  tipo: string;
  titulo: string;
  data: string;
  hora: string;
  local: string;
  link: string;
  descricao: string;
  categorias: string[];
  formato: string;
  lembrar: boolean;
  alcance: string;
  paraQuem: string;
  imagem: string | null;
};

const CAMPO =
  "block h-12 w-full min-w-0 appearance-none rounded-xl border border-borda bg-superficie px-3.5 text-base font-medium text-texto outline-none placeholder:text-mutado focus:border-roxo-claro";
const ROTULO = "flex min-w-0 flex-col gap-2 text-[13px] font-semibold text-suave";

const TIPOS: Record<Perfil, [string, string][]> = {
  embaixador: [["evento", "Evento"], ["lembrete", "Lembrete"]],
  coordenador: [["reuniao", "Reunião"], ["evento", "Evento"], ["lembrete", "Lembrete"]],
  admin: [["reuniao", "Reunião"], ["evento", "Evento"], ["lembrete", "Lembrete"]],
};

const PUBLICOS: Record<Perfil, [string, string, string][]> = {
  embaixador: [],
  coordenador: [
    ["grupos", "Meu grupo", "Todos os membros do grupo recebem."],
    ["pessoal", "Só eu", "Fica só na sua agenda."],
  ],
  admin: [
    ["todos", "Todos", "Vai para a agenda de todos os usuários."],
    ["publico", "Público", "Fica visível em Eventos, sem entrar na agenda de ninguém."],
    ["grupos", "Grupos", "Escolha um ou mais grupos."],
    ["pessoas", "Pessoas", "Escolha pessoas específicas."],
    ["pessoal", "Só eu", "Fica só na sua agenda."],
  ],
};

const NOME_PERFIL: Record<Perfil, string> = { admin: "Admin", coordenador: "Coordenador", embaixador: "Embaixador" };

function Chip({ nome, valor, marcado, onChange, children, tipo = "radio" }: {
  nome: string;
  valor: string;
  marcado: boolean;
  onChange: () => void;
  children: React.ReactNode;
  tipo?: "radio" | "checkbox";
}) {
  return (
    <label
      className={`flex h-10 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-roxo-claro ${marcado ? "border-roxo-claro bg-roxo" : "border-linha-forte"}`}
    >
      <input type={tipo} name={nome} value={valor} checked={marcado} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

export function FormularioNovo({
  usuario,
  perfil,
  grupos,
  pessoas,
  formatos,
  evento,
}: {
  usuario: string;
  perfil: Perfil;
  grupos: Item[];
  pessoas: Item[];
  /** Formatos ativos cadastrados pelo Admin (Café & Conexões, Innovation Day...). */
  formatos: Item[];
  evento?: EventoEditavel;
}) {
  const [r, acao, enviando] = useActionState<ResultadoEvento, FormData>(evento ? editarEvento : criarEvento, {});
  // Na edição: compromisso pessoal não vira reunião, e o tipo atual sempre aparece.
  const tipos = evento
    ? TIPOS.admin.filter(([v]) => v === evento.tipo || (TIPOS[perfil].some(([p]) => p === v) && !(v === "reuniao" && evento.alcance === "pessoal")))
    : TIPOS[perfil];
  const [tipo, setTipo] = useState(evento?.tipo ?? tipos[0][0]);
  const [alcance, setAlcance] = useState(PUBLICOS[perfil][0]?.[0] ?? "pessoal");
  const [escolhidosGrupos, setEscolhidosGrupos] = useState<string[]>(grupos.length === 1 ? [grupos[0].id] : []);
  const [escolhidasPessoas, setEscolhidasPessoas] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [lembrar, setLembrar] = useState(evento?.lembrar ?? true);
  const [categorias, setCategorias] = useState<string[]>(evento?.categorias ?? []);

  const alternar = (lista: string[], id: string) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]);
  // Reunião precisa de público: "Só eu" some quando o tipo é reunião.
  const publicos = PUBLICOS[perfil].filter(([v]) => !(tipo === "reuniao" && v === "pessoal"));
  const escolherTipo = (valor: string) => {
    setTipo(valor);
    if (valor === "reuniao" && alcance === "pessoal" && publicos[0]) setAlcance(publicos[0][0]);
  };
  const ajuda = publicos.find(([v]) => v === alcance)?.[2];
  const filtradas = pessoas.filter((p) => p.nome.toLowerCase().includes(busca.trim().toLowerCase()));

  return (
    <form action={acao} className="flex flex-col">
      <div className="flex items-center gap-3 border-b border-borda px-5 py-4">
        {evento ? <input type="hidden" name="id" value={evento.id} /> : null}
        <Link href="/agenda" aria-label="Fechar" className="-ml-2 flex size-11 items-center justify-center text-2xl">
          ×
        </Link>
        <h1 className="flex-1 text-xl font-semibold">{evento ? "Editar compromisso" : "Novo compromisso"}</h1>
        <span className="rounded-full bg-linha px-2.5 py-1 text-[11px] font-semibold text-suave">{NOME_PERFIL[perfil]}</span>
      </div>

      <div className="flex flex-col gap-5 px-5 pt-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13px] font-semibold text-suave">Tipo</legend>
          <div className="flex gap-2">
            {tipos.map(([valor, rotulo]) => (
              <Chip key={valor} nome="tipo" valor={valor} marcado={tipo === valor} onChange={() => escolherTipo(valor)}>
                {rotulo}
              </Chip>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13px] font-semibold text-suave">Categoria</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIAS.map(({ valor, rotulo }) => (
              <Chip
                key={valor}
                tipo="checkbox"
                nome="categorias"
                valor={valor}
                marcado={categorias.includes(valor)}
                onChange={() => setCategorias(alternar(categorias, valor))}
              >
                {rotulo}
              </Chip>
            ))}
          </div>
        </fieldset>

        {formatos.length && tipo !== "lembrete" ? (
          <label className={ROTULO}>
            Formato (opcional)
            <select name="formato" defaultValue={evento?.formato ?? ""} className={CAMPO}>
              <option value="">Sem formato</option>
              {formatos.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <ImagemEvento usuario={usuario} atual={evento?.imagem} />

        <label className={ROTULO}>
          Título
          <input name="titulo" defaultValue={evento?.titulo} required minLength={2} maxLength={120} placeholder="Ex.: Reunião embaixadores Gaspar" className={CAMPO} />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className={ROTULO}>
            Data
            <input name="data" type="date" defaultValue={evento?.data} required className={CAMPO} />
          </label>
          <label className={ROTULO}>
            Hora
            <input name="hora" type="time" defaultValue={evento?.hora} required className={CAMPO} />
          </label>
        </div>

        <label className={ROTULO}>
          Local
          <input name="local" defaultValue={evento?.local} maxLength={160} placeholder="Ex.: Lince Tech" className={CAMPO} />
        </label>

        <label className={ROTULO}>
          Link da reunião online (opcional)
          <input name="link" defaultValue={evento?.link} type="url" inputMode="url" maxLength={500} placeholder="https://" className={CAMPO} />
        </label>

        <fieldset className="flex flex-col gap-2 rounded-2xl border border-roxo-borda bg-roxo-fundo p-4">
          <legend className="sr-only">Para quem</legend>
          <span className="text-[13px] font-semibold text-roxo-claro">Para quem</span>
          {evento ? (
            <span className="text-[15px]">{evento.paraQuem}. Para mudar o público, apague e crie de novo.</span>
          ) : perfil === "embaixador" ? (
            <>
              <input type="hidden" name="alcance" value="pessoal" />
              <span className="text-[15px]">Só eu (compromisso pessoal)</span>
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {publicos.map(([valor, rotulo]) => (
                  <Chip key={valor} nome="alcance" valor={valor} marcado={alcance === valor} onChange={() => setAlcance(valor)}>
                    {rotulo}
                  </Chip>
                ))}
              </div>
              <span className="text-[13px] text-suave">{ajuda}</span>
            </>
          )}

          {!evento && alcance === "grupos" && grupos.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {grupos.map((g) => (
                <Chip
                  key={g.id}
                  tipo="checkbox"
                  nome="grupos"
                  valor={g.id}
                  marcado={escolhidosGrupos.includes(g.id)}
                  onChange={() => setEscolhidosGrupos(alternar(escolhidosGrupos, g.id))}
                >
                  {g.nome}
                </Chip>
              ))}
            </div>
          ) : null}
          {!evento && alcance === "grupos" && grupos.length === 0 ? (
            <span className="text-[13px] text-erro">Ainda não há grupos cadastrados.</span>
          ) : null}

          {!evento && alcance === "pessoas" ? (
            <div className="flex flex-col gap-2 pt-1">
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar pelo nome"
                aria-label="Buscar pessoa"
                className={`${CAMPO} h-11 bg-fundo`}
              />
              <div className="flex max-h-56 flex-col overflow-y-auto">
                {filtradas.map((p) => (
                  <label key={p.id} className="flex min-h-11 items-center gap-3 border-b border-borda text-[15px]">
                    <input
                      type="checkbox"
                      name="pessoas"
                      value={p.id}
                      checked={escolhidasPessoas.includes(p.id)}
                      onChange={() => setEscolhidasPessoas(alternar(escolhidasPessoas, p.id))}
                      className="size-5 accent-roxo"
                    />
                    {p.nome}
                  </label>
                ))}
                {filtradas.length === 0 ? <span className="py-2 text-[13px] text-mutado">Ninguém encontrado.</span> : null}
              </div>
              {/* Mantém no envio quem foi marcado e saiu da lista pela busca. */}
              {escolhidasPessoas
                .filter((id) => !filtradas.some((p) => p.id === id))
                .map((id) => (
                  <input key={id} type="hidden" name="pessoas" value={id} />
                ))}
              {escolhidasPessoas.length ? (
                <span className="text-[13px] text-suave">
                  {escolhidasPessoas.length === 1 ? "1 pessoa escolhida" : `${escolhidasPessoas.length} pessoas escolhidas`}
                </span>
              ) : null}
            </div>
          ) : null}
        </fieldset>

        <label className={ROTULO}>
          Descrição
          <textarea
            name="descricao"
            defaultValue={evento?.descricao}
            rows={3}
            maxLength={2000}
            placeholder="Pauta, observações ou link"
            className="resize-none rounded-xl border border-borda bg-superficie px-3.5 py-3 text-[15px] text-texto outline-none placeholder:text-mutado focus:border-roxo-claro"
          />
        </label>

        <label className="flex min-h-[52px] cursor-pointer items-center gap-3 text-[15px]">
          <span className="flex-1">Lembrar 1 dia antes</span>
          <input type="checkbox" name="lembrar" checked={lembrar} onChange={() => setLembrar(!lembrar)} className="peer sr-only" />
          <span
            aria-hidden="true"
            className={`flex h-7 w-12 items-center rounded-full p-[3px] peer-focus-visible:outline-2 peer-focus-visible:outline-roxo-claro ${lembrar ? "justify-end bg-roxo" : "justify-start bg-borda"}`}
          >
            <span className="size-[22px] rounded-full bg-white" />
          </span>
        </label>

        {r.erro ? (
          <p role="alert" className="text-sm text-erro">
            {r.erro}
          </p>
        ) : null}

        <button type="submit" disabled={enviando} className="h-14 rounded-2xl bg-roxo text-[17px] font-semibold disabled:opacity-60">
          {enviando ? "Salvando..." : evento ? "Salvar alterações" : "Salvar na agenda"}
        </button>
      </div>
    </form>
  );
}
