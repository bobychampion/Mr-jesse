export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-panel px-4 py-12">
      <div className="mb-8 text-center">
        <div className="flex items-center justify-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/farms-mark.svg" alt="" className="h-9 w-9 rounded-lg bg-white p-1" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/energy-mark.svg" alt="" className="h-9 w-9 rounded-lg bg-white p-1" />
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-acilles text-xs font-bold text-white">AI</span>
        </div>
        <p className="mt-5 text-xs font-semibold tracking-[0.25em] text-white/50 uppercase">Xanthos</p>
        <p className="text-2xl font-bold text-white">Group Hub</p>
      </div>
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl sm:p-8">{children}</div>
      <p className="mt-8 text-center text-xs text-white/40">Xanthos Farms · Xanthos Energy · Acilles International</p>
    </div>
  );
}
