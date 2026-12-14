import "server-only";

import { after } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";

import { criarClienteAdmin } from "@/lib/supabase/admin";

type Pendente = { id: string; usuario_id: string; titulo: string; texto: string | null; link: string };
type Assinatura = { id: string; usuario_id: string; endpoint: string; p256dh: string; auth: string };

/**
 * Envia o push dos alertas novos, depois da resposta (não atrasa a tela).
 *
 * Quem recebe o quê já foi decidido pelo banco: os alertas nascem por gatilho, dentro da
 * mesma ação que passou pela RLS. Aqui a chave de serviço só lê os alertas pendentes e as
 * assinaturas de push, e marca o envio. Sem as chaves VAPID configuradas, não faz nada.
 */
export function dispararPush() {
  after(async () => {
    const publica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privada = process.env.VAPID_PRIVATE_KEY;
    if (!publica || !privada || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
    setVapidDetails(process.env.VAPID_SUBJECT || "mailto:conectaamve@institutogene.org.br", publica, privada);

    const admin = criarClienteAdmin();
    const desde = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    // Reserva os pendentes de uma vez: duas chamadas ao mesmo tempo não mandam o mesmo push.
    const { data: pendentes } = await admin
      .from("alertas")
      .update({ push_enviado_em: new Date().toISOString() })
      .is("push_enviado_em", null)
      .is("lido_em", null)
      .gte("criado_em", desde)
      .select("id, usuario_id, titulo, texto, link")
      .returns<Pendente[]>();
    if (!pendentes?.length) return;

    const pessoas = [...new Set(pendentes.map((a) => a.usuario_id))];
    const { data: assinaturas } = await admin
      .from("push_assinaturas")
      .select("id, usuario_id, endpoint, p256dh, auth")
      .in("usuario_id", pessoas)
      .returns<Assinatura[]>();
    if (!assinaturas?.length) return;

    const vencidas: string[] = [];
    await Promise.all(
      pendentes.flatMap((alerta) =>
        assinaturas
          .filter((s) => s.usuario_id === alerta.usuario_id)
          .map(async (s) => {
            try {
              await sendNotification(
                { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
                JSON.stringify({ titulo: alerta.titulo, texto: alerta.texto ?? "", link: `/alertas/${alerta.id}`, tag: alerta.id }),
                { TTL: 60 * 60 * 24 },
              );
            } catch (erro) {
              const status = (erro as { statusCode?: number }).statusCode;
              // Aparelho desinstalou o app ou cancelou a permissão.
              if (status === 404 || status === 410) vencidas.push(s.id);
            }
          }),
      ),
    );
    if (vencidas.length) await admin.from("push_assinaturas").delete().in("id", vencidas);
  });
}
