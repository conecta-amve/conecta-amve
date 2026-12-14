import { sair } from "@/app/entrar/actions";
import { IconeSair } from "@/components/icones";

export function BotaoSair() {
  return (
    <form action={sair} className="px-5">
      <button
        type="submit"
        className="flex min-h-[60px] w-full items-center gap-4 px-2 text-left text-[17px] font-medium text-mutado"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#2C2B2B]">
          <IconeSair />
        </span>
        Sair
      </button>
    </form>
  );
}
