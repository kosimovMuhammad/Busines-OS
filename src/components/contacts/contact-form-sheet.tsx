"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import {
  useCreateContactMutation,
  useGetContactsQuery,
  useUpdateContactMutation,
} from "@/lib/api/contacts.api";
import {
  createContactSchema,
  E164_REGEX,
  normalizePhoneInput,
  type ContactFormValues,
} from "@/lib/schemas/contact.schema";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { isRecordModified } from "@/lib/errorMessages";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import type { Contact } from "@/types/api";

const UNASSIGNED = "__unassigned__";

const inputClass =
  "w-full rounded-md border border-border-strong bg-surface px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";

const labelClass = "text-xs font-medium text-text-secondary";

function Field({
  label,
  htmlFor,
  required,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
        {required && <span className="ml-0.5 text-accent-primary">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function ContactFormSheet({
  open,
  onOpenChange,
  contact,
  onOpenContact,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact: Contact | null;
  onOpenContact?: (id: string) => void;
}) {
  const t = useTranslations("pages.contacts.form");
  const tValidation = useTranslations("validation");
  const isEdit = !!contact;

  const { data: users, isLoading: usersLoading } = useGetUsersQuery();
  const { data: branches, isLoading: branchesLoading } = useGetBranchesQuery();
  const [createContact, { isLoading: isCreating }] = useCreateContactMutation();
  const [updateContact, { isLoading: isUpdating }] = useUpdateContactMutation();
  const isSubmitting = isCreating || isUpdating;
  const canMutate = useCanMutate("contacts", isEdit ? "update" : "create");

  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [branchId, setBranchId] = useState("");
  const [createAnother, setCreateAnother] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(
      createContactSchema({
        required: tValidation("required"),
        invalidEmail: tValidation("invalidEmail"),
        invalidPhone: tValidation("invalidPhone"),
      })
    ),
    defaultValues: { firstName: "" },
  });

  useEffect(() => {
    if (!open) return;
    reset({
      firstName: contact?.firstName ?? "",
      lastName: contact?.lastName ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      position: contact?.position ?? "",
      companyName: contact?.companyName ?? "",
      notes: contact?.notes ?? "",
      ownerId: contact?.ownerId ?? "",
    });
    setTags(contact?.tags ?? []);
    setTagInput("");
    setBranchId(contact?.branchId ?? "");
    setCreateAnother(false);
  }, [open, contact, reset]);

  const ownerId = watch("ownerId");
  const phoneValue = watch("phone") ?? "";

  // Duplicate-phone check: look the normalized number up while the user types.
  const normalizedPhone = normalizePhoneInput(phoneValue);
  const debouncedPhone = useDebounce(normalizedPhone, 400);
  const { data: phoneMatches } = useGetContactsQuery(
    { search: debouncedPhone, limit: 5 },
    { skip: !open || !E164_REGEX.test(debouncedPhone) }
  );
  const duplicate = E164_REGEX.test(debouncedPhone)
    ? phoneMatches?.data.find((c) => c.phone === debouncedPhone && c.id !== contact?.id)
    : undefined;

  const addTag = (raw: string) => {
    const value = raw.trim();
    if (!value) return;
    setTags((prev) => (prev.some((x) => x.toLowerCase() === value.toLowerCase()) ? prev : [...prev, value]));
    setTagInput("");
  };

  const suggested = t("suggestedTags")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && !tags.some((x) => x.toLowerCase() === s.toLowerCase()));

  const onSubmit = async (values: ContactFormValues) => {
    const pendingTag = tagInput.trim();
    const finalTags =
      pendingTag && !tags.includes(pendingTag) ? [...tags, pendingTag] : tags;
    const body = {
      firstName: values.firstName,
      lastName: values.lastName || undefined,
      email: values.email || undefined,
      phone: values.phone || undefined,
      position: values.position || undefined,
      companyName: values.companyName || undefined,
      notes: values.notes || undefined,
      ownerId: values.ownerId || undefined,
      branchId: branchId || undefined,
      tags: finalTags,
    };

    try {
      if (isEdit && contact) {
        await updateContact({ id: contact.id, body: { ...body, rowVersion: contact.rowVersion } }).unwrap();
        onOpenChange(false);
      } else {
        await createContact(body).unwrap();
        if (createAnother) {
          reset({ firstName: "", ownerId: values.ownerId });
          setTags([]);
          setTagInput("");
        } else {
          onOpenChange(false);
        }
      }
    } catch (error) {
      // Edited by someone else: close the stale sheet (the toast explains; reopening shows the latest).
      if (isRecordModified(error)) onOpenChange(false);
    }
  };

  const optionsLoading = usersLoading || branchesLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-2xl"
      >
        <DialogHeader className="flex-row items-center justify-between border-b border-border-subtle px-6 py-4">
          <DialogTitle className="text-base font-semibold">
            {isEdit ? t("editTitle") : t("createTitle")}
          </DialogTitle>
          <DialogClose
            render={
              <button
                type="button"
                className="flex size-7 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-elevated hover:text-text-primary"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>
        </DialogHeader>

        <form
          id="contact-form"
          onSubmit={handleSubmit(onSubmit)}
          className="grid flex-1 grid-cols-1 gap-x-4 gap-y-4 overflow-y-auto px-6 py-5 sm:grid-cols-2"
        >
          <Field label={t("firstName")} htmlFor="contact-firstName" required error={errors.firstName?.message}>
            <input
              id="contact-firstName"
              className={inputClass}
              placeholder={t("firstNamePlaceholder")}
              {...register("firstName")}
            />
          </Field>

          <Field label={t("lastName")} htmlFor="contact-lastName">
            <input
              id="contact-lastName"
              className={inputClass}
              placeholder={t("lastNamePlaceholder")}
              {...register("lastName")}
            />
          </Field>

          <Field label={t("phone")} htmlFor="contact-phone" error={errors.phone?.message}>
            <input
              id="contact-phone"
              className={inputClass}
              placeholder="+992"
              inputMode="tel"
              {...register("phone")}
            />
          </Field>

          <Field label={t("email")} htmlFor="contact-email" error={errors.email?.message}>
            <input
              id="contact-email"
              className={inputClass}
              type="email"
              placeholder="name@example.tj"
              {...register("email")}
            />
          </Field>

          {duplicate && (
            <p className="text-xs text-danger sm:col-span-2">
              {t("duplicate", {
                name: [duplicate.firstName, duplicate.lastName].filter(Boolean).join(" "),
              })}{" "}
              {onOpenContact && (
                <button
                  type="button"
                  className="text-accent-primary underline underline-offset-2"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenContact(duplicate.id);
                  }}
                >
                  {t("openDuplicate")}
                </button>
              )}
            </p>
          )}

          <Field label={t("position")} htmlFor="contact-position">
            <input
              id="contact-position"
              className={inputClass}
              placeholder={t("positionPlaceholder")}
              {...register("position")}
            />
          </Field>

          <Field label={t("companyName")} htmlFor="contact-companyName">
            <input
              id="contact-companyName"
              className={inputClass}
              placeholder={t("companyPlaceholder")}
              {...register("companyName")}
            />
          </Field>

          <Field label={t("branch")} htmlFor="contact-branch">
            {optionsLoading ? (
              <Skeleton className="h-9 w-full rounded-lg" />
            ) : (
              <Select
                value={branchId || UNASSIGNED}
                onValueChange={(v) => setBranchId(v === UNASSIGNED || !v ? "" : v)}
              >
                <SelectTrigger id="contact-branch" className="w-full">
                  <SelectValue>
                    {(value: string) =>
                      !value || value === UNASSIGNED
                        ? t("selectBranch")
                        : (branches?.find((b) => b.id === value)?.name ?? t("selectBranch"))
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNASSIGNED}>{t("selectBranch")}</SelectItem>
                  {branches?.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>

          <Field label={t("owner")} htmlFor="contact-owner">
            {optionsLoading ? (
              <Skeleton className="h-9 w-full rounded-lg" />
            ) : (
              <Select
                value={ownerId || UNASSIGNED}
                onValueChange={(v) => setValue("ownerId", v === UNASSIGNED || !v ? "" : v)}
              >
                <SelectTrigger id="contact-owner" className="w-full">
                  <SelectValue>
                    {(value: string) =>
                      !value || value === UNASSIGNED
                        ? t("unassigned")
                        : (users?.find((u) => u.id === value)?.name ?? t("unassigned"))
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNASSIGNED}>{t("unassigned")}</SelectItem>
                  {users?.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>

          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="contact-tags" className={labelClass}>
              {t("tags")}
            </label>
            <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2 py-1 focus-within:border-accent-primary focus-within:ring-3 focus-within:ring-ring">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-md bg-surface-elevated px-2 py-0.5 text-xs text-text-primary"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => setTags((prev) => prev.filter((x) => x !== tag))}
                    className="text-text-tertiary hover:text-text-primary"
                    aria-label={tag}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <input
                id="contact-tags"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTag(tagInput);
                  } else if (e.key === "Backspace" && !tagInput && tags.length) {
                    setTags((prev) => prev.slice(0, -1));
                  }
                }}
                placeholder={t("addTag")}
                className="min-w-24 flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-tertiary"
              />
            </div>
            {suggested.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {suggested.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addTag(s)}
                    className="rounded-md border border-border-subtle px-2 py-0.5 text-xs text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary"
                  >
                    + {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="contact-notes" className={labelClass}>
              {t("notes")}
            </label>
            <textarea
              id="contact-notes"
              placeholder={t("notesPlaceholder")}
              className={cn(inputClass, "min-h-20 resize-none")}
              {...register("notes")}
            />
          </div>
        </form>

        <div className="flex items-center justify-between gap-3 border-t border-border-subtle px-6 py-4">
          {isEdit ? (
            <span />
          ) : (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-text-secondary">
              <Checkbox
                checked={createAnother}
                onCheckedChange={(checked) => setCreateAnother(!!checked)}
              />
              {t("createAnother")}
            </label>
          )}
          <div className="flex items-center gap-2">
            <DialogClose render={<Button type="button" variant="ghost" />}>
              {t("cancel")}
            </DialogClose>
            <Button type="submit" form="contact-form" disabled={isSubmitting || !canMutate}>
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? t("save") : t("create")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
