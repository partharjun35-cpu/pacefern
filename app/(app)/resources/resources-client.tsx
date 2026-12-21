"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import {
  EmptyState,
  ErrorBanner,
  ErrorPanel,
  Labeled,
  PageHeader,
  PageSkeleton,
  SubjectPill,
} from "@/components/ui/primitives";
import { useToast } from "@/components/toast-provider";
import { useT } from "@/components/language-provider";
import { createClient } from "@/lib/supabase/client";
import type { Resource, Subject } from "@/lib/types";
import { cn, getErrorMessage } from "@/lib/utils";

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function ResourcesClient() {
  const { toast } = useToast();
  const t = useT();
  const [resources, setResources] = useState<Resource[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [viewing, setViewing] = useState<Resource | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Resource | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [resourcesRes, subjectsRes] = await Promise.all([
        supabase.from("resources").select("*").order("created_at", { ascending: false }),
        supabase.from("subjects").select("*").order("name", { ascending: true }),
      ]);
      const firstError = resourcesRes.error || subjectsRes.error;
      if (firstError) {
        throw new Error(`${firstError.message} Make sure the database schema from supabase/schema.sql has been applied.`);
      }
      setResources((resourcesRes.data as Resource[]) ?? []);
      setSubjects((subjectsRes.data as Subject[]) ?? []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your resources."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((subject) => map.set(subject.id, subject));
    return map;
  }, [subjects]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return resources;
    return resources.filter((resource) => {
      const subject = resource.subject_id ? subjectMap.get(resource.subject_id)?.name ?? "" : "";
      const haystack = `${resource.title} ${resource.url} ${subject}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [resources, search, subjectMap]);

  function openNew() {
    setTitle("");
    setUrl("");
    setSubjectId("");
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave() {
    setFormError(null);
    const trimmedTitle = title.trim();
    const trimmedUrl = url.trim();
    if (!trimmedTitle) {
      setFormError("Give this resource a name.");
      return;
    }
    if (trimmedTitle.length > 120) {
      setFormError("Keep the name under 120 characters.");
      return;
    }
    if (!trimmedUrl) {
      setFormError("Paste a link.");
      return;
    }
    if (!isValidUrl(trimmedUrl)) {
      setFormError("Enter a valid http or https link.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
      const { error: insertError } = await supabase.from("resources").insert({
        user_id: user.id,
        title: trimmedTitle,
        url: trimmedUrl,
        subject_id: subjectId || null,
      });
      if (insertError) throw insertError;
      toast("Resource saved.");
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not save this resource."));
    } finally {
      setSaving(false);
    }
  }

  function askDelete(resource: Resource) {
    setDeleteTarget(resource);
    setConfirmDelete(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase.from("resources").delete().eq("id", deleteTarget.id);
      if (deleteError) throw deleteError;
      setResources((current) => current.filter((item) => item.id !== deleteTarget.id));
      if (viewing?.id === deleteTarget.id) setViewing(null);
      setConfirmDelete(false);
      toast("Resource deleted.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete this resource."), "error");
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  if (loading && resources.length === 0) return <PageSkeleton />;
  if (error && resources.length === 0) {
    return <ErrorPanel message={error} onRetry={() => void loadData()} />;
  }

  return (
    <div>
      <PageHeader
        eyebrow={t("resources.eyebrow")}
        title={t("resources.title")}
        description={t("resources.description")}
        actions={
          <button type="button" onClick={openNew} className="btn btn-primary">
            <Plus className="h-4 w-4" /> {t("resources.addResource")}
          </button>
        }
      />

      {error && <ErrorBanner message={error} />}

      <div className="card animate-enter mb-4 flex flex-col gap-3 p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="input py-2.5 pl-10 pr-9 text-[13px]"
            placeholder={t("resources.searchPlaceholder")}
            aria-label="Search resources"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition hover:bg-panel-3 hover:text-ink"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <span className="chip w-fit border-line bg-panel-2 text-ink-2">
          {resources.length} resource{resources.length === 1 ? "" : "s"}
        </span>
      </div>

      {filtered.length === 0 ? (
        <section className="card animate-enter">
          {resources.length === 0 ? (
            <EmptyState
              icon={Globe}
              title={t("resources.noResources")}
              description={t("resources.noResourcesDesc")}
              action={
                <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
                  <Plus className="h-3.5 w-3.5" /> {t("resources.addFirstResource")}
                </button>
              }
              className="py-16"
            />
          ) : (
            <EmptyState
              icon={Search}
              title={t("resources.noMatch")}
              description={t("resources.noMatchDesc")}
              action={
                <button type="button" onClick={() => setSearch("")} className="btn btn-secondary btn-sm">
                  <X className="h-3.5 w-3.5" /> {t("common.clear")}
                </button>
              }
              className="py-16"
            />
          )}
        </section>
      ) : (
        <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((resource) => {
            const subject = resource.subject_id ? subjectMap.get(resource.subject_id) : null;
            return (
              <article key={resource.id} className="card card-hover group flex flex-col overflow-hidden">
                <button
                  type="button"
                  onClick={() => setViewing(resource)}
                  className="flex flex-1 flex-col p-5 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      {subject ? (
                        <SubjectPill name={subject.name} color={subject.color} className="font-semibold" />
                      ) : (
                        <span className="text-[11px] font-semibold text-muted">{t("dashboard.general")}</span>
                      )}
                    </div>
                    <Globe className="h-4 w-4 shrink-0 text-muted" />
                  </div>
                  <h3 className="mt-3 line-clamp-2 text-[15px] font-extrabold leading-6 tracking-tight text-ink">
                    {resource.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 break-all text-[12px] leading-6 text-muted">
                    {resource.url}
                  </p>
                </button>
                <div className="flex items-center gap-1 border-t border-line bg-panel-2/40 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setViewing(resource)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold text-ink-2 transition hover:bg-panel hover:text-ink"
                  >
                    <Globe className="h-3.5 w-3.5" /> {t("resources.openHere")}
                  </button>
                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold text-ink-2 transition hover:bg-panel hover:text-ink"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> New tab
                  </a>
                  <button
                    type="button"
                    onClick={() => askDelete(resource)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-bold text-muted transition hover:bg-rose-500/10 hover:text-rose-500"
                    aria-label={`Delete ${resource.title}`}
                    title="Delete resource"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Viewer modal */}
      <Modal
        open={viewing !== null}
        onClose={() => setViewing(null)}
        title={viewing?.title ?? "Resource"}
        description={viewing ? viewing.url : undefined}
        size="lg"
        footer={
          viewing ? (
            <>
              <button type="button" onClick={() => askDelete(viewing)} className="btn btn-danger sm:mr-auto">
                <Trash2 className="h-4 w-4" /> {t("common.delete")}
              </button>
              <a
                href={viewing.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <ExternalLink className="h-4 w-4" /> {t("resources.openInNewTab")}
              </a>
              <button type="button" onClick={() => setViewing(null)} className="btn btn-primary">
                {t("common.close")}
              </button>
            </>
          ) : undefined
        }
      >
        {viewing && (
          <div className="space-y-3">
            <p className="text-[11px] leading-5 text-muted">
              {t("resources.embedNote")}
            </p>
            <div className="overflow-hidden rounded-xl border border-line bg-panel-2">
              <iframe
                src={viewing.url}
                title={viewing.title}
                className="h-[520px] w-full"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Add modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={t("resources.addResource")}
        description={t("resources.addResourceDesc")}
        size="md"
        closeDisabled={saving}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} disabled={saving} className="btn btn-secondary">
              {t("common.cancel")}
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className="btn btn-primary">
              {saving ? <Loader2 className="spinner h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving ? t("common.saving") : t("resources.saveResource")}
            </button>
          </>
        }
      >
        {formError && <ErrorBanner message={formError} />}
        <div className="space-y-4">
                      <Labeled label={t("resources.name")} htmlFor="resource-title">
            <input
              id="resource-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="input"
              placeholder="e.g. Physics Wallah"
              maxLength={120}
            />
          </Labeled>
                      <Labeled label={t("resources.link")} htmlFor="resource-url">
            <input
              id="resource-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              className="input"
              placeholder="https://www.pw.live/..."
              type="url"
            />
          </Labeled>
                      <Labeled label={t("resources.subjectOptional")} htmlFor="resource-subject">
            <select
              id="resource-subject"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
              className="input"
            >
              <option value="">{t("resources.generalNoSubject")}</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </Labeled>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => {
          setConfirmDelete(false);
          setDeleteTarget(null);
        }}
        onConfirm={handleDelete}
        title={t("resources.deleteResource")}
        message={`${deleteTarget?.title ?? t("resources.thisResource")} ${t("resources.deleteResourceMsg")}`}
        confirmLabel={t("resources.deleteResource")}
        loading={deleting}
      />
    </div>
  );
}