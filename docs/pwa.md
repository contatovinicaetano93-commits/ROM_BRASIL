# PWA da intranet ROM Brasil

A intranet em https://rom-club.vercel.app pode ser instalada na tela inicial do iPhone e do Android. O ícone abre em modo standalone (sem barra do navegador).

## O que entra no cache

O service worker (`public/sw.js`) guarda só o shell público: página `/offline`, ícones e estáticos `/_next/static`. Pedidos `/api/*` e HTML autenticado **não** vão para o Cache Storage — o cache é por origem, não por usuário.

Login continua no cookie `rom_session` (`SameSite=Lax`, `Secure` em HTTPS, `path=/`), válido no Safari standalone.

## Push (V1)

- Tabela `push_subscriptions` (migration `049_push_subscriptions` e `ensureIntranetSchema`, para o banco da intranet).
- Inscrição em `/ajuda`, só depois do login e de um toque explícito.
- Helper de servidor: `sendPushToUser(userKey, payload)` em `src/lib/push/send.ts`.
- Sem chaves VAPID o fluxo fica desligado (a UI explica).

Gerar chaves (não commitar a privada):

```bash
npx web-push generate-vapid-keys
```

Variáveis:

- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (opcional, `mailto:...`)

Ainda falta para produção de avisos reais: aplicar a migration no Neon, gravar as VAPID na Vercel e ligar `sendPushToUser` aos eventos de negócio (hoje só existe o envio de teste para o próprio usuário).

## App nativo já no repositório

`mobile/` é um shell **Capacitor** (`com.rom.brasil`) que abre a mesma URL de produção. Não é TWA. A PWA é o caminho imediato para a equipe; as lojas podem reutilizar este trabalho depois (TWA no Play ou manter o Capacitor). Nada foi publicado.
