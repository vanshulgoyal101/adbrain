import { PublicFooter, PublicHeader } from "@/components/public-chrome";

/** Shared shell for public legal/content pages (privacy, terms). */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <PublicHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 rounded-t-[2rem] bg-white px-6 py-12 shadow-[0_-12px_40px_-32px_rgba(20,38,63,.45)] sm:px-10 sm:py-16">
        <h1 className="font-display text-4xl font-bold tracking-[-.04em] text-slate-900 sm:text-6xl">
          {title}
        </h1>
        <p className="mt-4 text-sm text-slate-500">Last updated: {updated}</p>
        <div className="mt-10 max-w-none text-[1.05rem] leading-8 text-slate-700 [&_a]:inline-flex [&_a]:min-h-[44px] [&_a]:items-center [&_a]:font-semibold [&_a]:text-blue-700 [&_a]:underline [&_h2]:mt-12 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-[-.02em] [&_h2]:text-slate-900 [&_li]:mt-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-6">
          {children}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
