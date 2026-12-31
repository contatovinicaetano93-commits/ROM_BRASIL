import Link from 'next/link'

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-background px-5 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center">
        <p className="text-[0.65rem] uppercase tracking-[0.25em] text-gold">ROM</p>
        <h1 className="mt-2 text-xl font-semibold">Sem conexão</h1>
        <p className="mt-2 text-sm text-muted">
          A intranet precisa de internet para abrir os dados da unidade. Quando a rede voltar, tente de novo.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-foreground px-4 py-3 text-sm font-medium text-background"
        >
          Tentar novamente
        </Link>
      </div>
    </main>
  )
}
