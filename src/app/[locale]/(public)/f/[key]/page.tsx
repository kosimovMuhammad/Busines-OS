import { PublicForm } from "@/components/web-forms/public-form";

export const metadata = { robots: { index: false, follow: false } };

export default async function PublicFormPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <PublicForm formKey={key} />;
}
