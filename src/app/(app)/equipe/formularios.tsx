"use client";

import { useActionState, useState } from "react";

import { BOTAO, CAMPO, ROTULO } from "@/components/estilos";
import { cadastrarPessoa, criarGrupo, editarGrupo, editarPessoa, gerarNovaSenha, incluirNoGrupo, type Resultado } from "./actions";

const inicial: Resultado = {};

function Aviso({ r }: { r: Resultado }) {
  if (r.erro) {
    return (
      <p role="alert" className="mt-3 text-sm text-erro">
        {r.erro}
      </p>
    );
  }
  if (!r.ok) return null;
  return (
    <div role="status" className="mt-3 rounded-xl bg-roxo/30 p-4 text-sm ring-1 ring-roxo">
      <p className="font-semibold">{r.ok}</p>
      {r.senha ? (
        <>
          <p className="mt-2">Mande para a pessoa (só aparece agora):</p>
          <p className="mt-1 select-all rounded-lg bg-fundo px-3 py-2 font-mono">
            Login: {r.para}
            <br />
            Senha temporária: {r.senha}
          </p>
          <p className="mt-2 text-xs text-mutado">No primeiro acesso ela cria a própria senha.</p>
        </>
      ) : null}
    </div>
  );
}

export function NovoGrupo() {
  const [r, acao, enviando] = useActionState(criarGrupo, inicial);
  return (
    <form action={acao} className="flex flex-col">
      <label className={ROTULO}>
        Nome do grupo
        <input name="nome" required className={CAMPO} placeholder="Ex.: Gaspar" />
      </label>
      <label className={`${ROTULO} mt-4`}>
        Cidade
        <input name="cidade" className={CAMPO} />
      </label>
      <button type="submit" disabled={enviando} className={`${BOTAO} mt-5`}>
        {enviando ? "Criando..." : "Criar grupo"}
      </button>
      <Aviso r={r} />
    </form>
  );
}

type Grupo = { id: string; nome: string };

export function NovaPessoa({ grupos, ehAdmin }: { grupos: Grupo[]; ehAdmin: boolean }) {
  const [r, acao, enviando] = useActionState(cadastrarPessoa, inicial);
  const [papel, setPapel] = useState("embaixador");
  return (
    <form action={acao} className="flex flex-col">
      <label className={ROTULO}>
        Nome
        <input name="nome" required className={CAMPO} />
      </label>
      <label className={`${ROTULO} mt-4`}>
        E-mail
        <input name="email" type="email" inputMode="email" required className={CAMPO} />
      </label>
      {ehAdmin ? (
        <label className={`${ROTULO} mt-4`}>
          Papel
          <select name="papel" value={papel} onChange={(e) => setPapel(e.target.value)} className={CAMPO}>
            <option value="embaixador">Embaixador</option>
            <option value="coordenador">Coordenador</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      ) : (
        <input type="hidden" name="papel" value="embaixador" />
      )}
      {papel !== "admin" ? (
        <label className={`${ROTULO} mt-4`}>
          Grupo
          <select name="grupo" required className={CAMPO} defaultValue="">
            <option value="" disabled>
              Escolha
            </option>
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button type="submit" disabled={enviando} className={`${BOTAO} mt-5`}>
        {enviando ? "Cadastrando..." : "Cadastrar"}
      </button>
      <Aviso r={r} />
    </form>
  );
}

export function NovaSenha({ usuario, nome }: { usuario: string; nome: string }) {
  const [r, acao, enviando] = useActionState(gerarNovaSenha, inicial);
  return (
    <form action={acao}>
      <input type="hidden" name="usuario" value={usuario} />
      <input type="hidden" name="nome" value={nome} />
      <button type="submit" disabled={enviando} className="mt-1 text-xs font-semibold text-roxo-claro underline disabled:opacity-60">
        {enviando ? "Gerando..." : "Gerar nova senha"}
      </button>
      <Aviso r={r} />
    </form>
  );
}

export function EditarGrupo({ grupo }: { grupo: { id: string; nome: string; cidade: string | null; descricao: string | null } }) {
  const [r, acao, enviando] = useActionState(editarGrupo, inicial);
  return (
    <form action={acao} className="flex flex-col">
      <input type="hidden" name="id" value={grupo.id} />
      <label className={ROTULO}>
        Nome do grupo
        <input name="nome" required defaultValue={grupo.nome} className={CAMPO} />
      </label>
      <label className={`${ROTULO} mt-4`}>
        Cidade
        <input name="cidade" defaultValue={grupo.cidade ?? ""} className={CAMPO} />
      </label>
      <label className={`${ROTULO} mt-4`}>
        Descrição
        <textarea name="descricao" rows={3} maxLength={1000} defaultValue={grupo.descricao ?? ""} className={`${CAMPO} h-auto py-3`} />
      </label>
      <button type="submit" disabled={enviando} className={`${BOTAO} mt-5`}>
        {enviando ? "Salvando..." : "Salvar"}
      </button>
      <Aviso r={r} />
    </form>
  );
}

export type PessoaCompleta = {
  id: string;
  nome: string;
  email: string;
  nascimento: string;
  instituicao: string;
  helice: string;
  cidade: string;
  telefone: string;
  instagram: string;
  linkedin: string;
};

const HELICES = [
  ["governo", "Governo"],
  ["academia", "Academia"],
  ["empresa", "Empresa"],
  ["sociedade_civil", "Sociedade civil"],
];

/** Perfil completo editado pelo Admin. A foto só a própria pessoa troca. */
export function EditarPessoa({ pessoa }: { pessoa: PessoaCompleta }) {
  const [r, acao, enviando] = useActionState(editarPessoa, inicial);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={pessoa.id} />
      <label className={ROTULO}>
        Nome completo
        <input name="nome" required defaultValue={pessoa.nome} className={CAMPO} />
      </label>
      <label className={ROTULO}>
        E-mail de login
        <input name="email" type="email" required defaultValue={pessoa.email} className={CAMPO} />
      </label>
      <label className={ROTULO}>
        Data de nascimento
        <input name="nascimento" type="date" defaultValue={pessoa.nascimento} className={CAMPO} />
      </label>
      <label className={ROTULO}>
        Instituição
        <input name="instituicao" maxLength={120} defaultValue={pessoa.instituicao} className={CAMPO} />
      </label>
      <label className={ROTULO}>
        Hélice
        <select name="helice" defaultValue={pessoa.helice} className={CAMPO}>
          <option value="">Escolha</option>
          {HELICES.map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </select>
      </label>
      <label className={ROTULO}>
        Cidade
        <input name="cidade" maxLength={80} defaultValue={pessoa.cidade} className={CAMPO} />
      </label>
      <label className={ROTULO}>
        Telefone
        <input name="telefone" type="tel" maxLength={30} defaultValue={pessoa.telefone} className={CAMPO} />
      </label>
      <label className={ROTULO}>
        Instagram
        <input name="instagram" maxLength={200} defaultValue={pessoa.instagram} placeholder="@perfil" autoCapitalize="none" className={CAMPO} />
      </label>
      <label className={ROTULO}>
        LinkedIn
        <input name="linkedin" inputMode="url" maxLength={200} defaultValue={pessoa.linkedin} placeholder="https://linkedin.com/in/perfil" autoCapitalize="none" className={CAMPO} />
      </label>
      <button type="submit" disabled={enviando} className={`${BOTAO} mt-1`}>
        {enviando ? "Salvando..." : "Salvar"}
      </button>
      <Aviso r={r} />
    </form>
  );
}

export function IncluirNoGrupo({ usuario, grupos }: { usuario: string; grupos: Grupo[] }) {
  const [r, acao, enviando] = useActionState(incluirNoGrupo, inicial);
  return (
    <form action={acao} className="flex flex-col">
      <input type="hidden" name="usuario" value={usuario} />
      <div className="grid grid-cols-2 gap-3">
        <label className={ROTULO}>
          Grupo
          <select name="grupo" required defaultValue="" className={CAMPO}>
            <option value="" disabled>
              Escolha
            </option>
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
              </option>
            ))}
          </select>
        </label>
        <label className={ROTULO}>
          Papel
          <select name="papel" defaultValue="embaixador" className={CAMPO}>
            <option value="embaixador">Embaixador</option>
            <option value="coordenador">Coordenador</option>
          </select>
        </label>
      </div>
      <button type="submit" disabled={enviando} className={`${BOTAO} mt-4`}>
        {enviando ? "Incluindo..." : "Incluir no grupo"}
      </button>
      <Aviso r={r} />
    </form>
  );
}
