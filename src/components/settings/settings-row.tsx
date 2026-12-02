/** Design I41–I46: one settings section, its name and a short note on the left, the controls on the right. */
export function SettingsRow({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-border-subtle py-6 first:pt-2 last:border-0 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8">
      <div>
        <h3 className="text-[13px] font-semibold text-text-primary">{title}</h3>
        {hint && <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
