import { SettingsNav } from "@/components/settings/settings-nav";

// Nexus OS settings: a second navigation column beside the content (the main sidebar stays as is).
export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="-mx-4 -my-5 flex min-h-[calc(100vh-52px)] flex-col md:-mx-6 lg:flex-row">
      <SettingsNav />
      <div className="min-w-0 flex-1 space-y-5 px-4 py-5 md:px-8">{children}</div>
    </div>
  );
}
