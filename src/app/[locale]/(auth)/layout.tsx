import { AppIntlProvider } from "@/components/shared/app-intl-provider";

export default function AuthLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <AppIntlProvider params={params}>
      <div className="relative flex h-screen w-full items-center justify-center overflow-hidden bg-white px-4">
        <div className="relative z-10 w-full">{children}</div>
      </div>
    </AppIntlProvider>
  );
}
