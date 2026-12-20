"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Eye,
  FileText,
  Loader2,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Markdown } from "@/components/ui/markdown";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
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
import { createClient } from "@/lib/supabase/client";
import type { Chapter, Note, Subject } from "@/lib/types";
import { cn, formatTimestamp, getErrorMessage, truncate } from "@/lib/utils";

interface NoteFormState {
  title: string;
  subject_id: string;
  chapter_id: string;
  content: string;
}

function emptyNoteForm(): NoteFormState {
  return { title: "", subject_id: "", chapter_id: "", content: "" };
}

function noteSnippet(content: string, max = 170): string {
  const clean = content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`|\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return truncate(clean, max);
}

export function NotesClient() {
  const { toast } = useToast();
  const [notes, setNotes] = useState<Note[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");

  const [viewing, setViewing] = useState<Note | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [form, setForm] = useState<NoteFormState>(emptyNoteForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editorTab, setEditorTab] = useState<"write" | "preview">("write");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [notesRes, subjectsRes, chaptersRes] = await Promise.all([
        supabase.from("notes").select("*").order("updated_at", { ascending: false }),
        supabase.from("subjects").select("*").order("name", { ascending: true }),
        supabase.from("chapters").select("*").order("created_at", { ascending: true }),
      ]);
      const firstError = notesRes.error || subjectsRes.error || chaptersRes.error;
      if (firstError) {
        throw new Error(`${firstError.message} Make sure the database schema from supabase/schema.sql has been applied.`);
      }
      setNotes((notesRes.data as Note[]) ?? []);
      setSubjects((subjectsRes.data as Subject[]) ?? []);
      setChapters((chaptersRes.data as Chapter[]) ?? []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your notes."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("new") === "1") {
      setEditing(null);
      setForm(emptyNoteForm());
      setFormError(null);
      setEditorTab("write");
      setModalOpen(true);
    }
  }, []);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((subject) => map.set(subject.id, subject));
    return map;
  }, [subjects]);

  const chapterMap = useMemo(() => {
    const map = new Map<string, Chapter>();
    chapters.forEach((chapter) => map.set(chapter.id, chapter));
    return map;
  }, [chapters]);

  const subjectsWithCounts = useMemo(() => {
    const counts = new Map<string, number>();
    notes.forEach((note) => {
      if (note.subject_id) counts.set(note.subject_id, (counts.get(note.subject_id) ?? 0) + 1);
    });
    return counts;
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return notes.filter((note) => {
      if (subjectFilter !== "all") {
        if (subjectFilter === "none" && note.subject_id) return false;
        if (subjectFilter !== "none" && note.subject_id !== subjectFilter) return false;
      }
      if (query) {
        const subject = note.subject_id ? subjectMap.get(note.subject_id)?.name ?? "" : "";
        const chapter = note.chapter_id ? chapterMap.get(note.chapter_id)?.title ?? "" : "";
        const haystack = `${note.title} ${note.content} ${subject} ${chapter}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [notes, search, subjectFilter, subjectMap, chapterMap]);

  const hasFilters = search.trim().length > 0 || subjectFilter !== "all";
  const formChapters = form.subject_id ? chapters.filter((chapter) => chapter.subject_id === form.subject_id) : [];

  function openNew() {
    setEditing(null);
    setForm(emptyNoteForm());
    setFormError(null);
    setEditorTab("write");
    setModalOpen(true);
  }

  function openEdit(note: Note) {
    setEditing(note);
    setForm({
      title: note.title,
      subject_id: note.subject_id ?? "",
      chapter_id: note.chapter_id ?? "",
      content: note.content,
    });
    setFormError(null);
    setEditorTab("write");
    setViewing(null);
    setModalOpen(true);
  }

  function askDelete(note: Note) {
    setDeleteTarget(note);
    setConfirmDelete(true);
  }

  function clearFilters() {
    setSearch("");
    setSubjectFilter("all");
  }

  async function handleSave() {
    setFormError(null);
    const title = form.title.trim();
    if (!title) {
      setFormError("Give this note a title.");
      return;
    }
    if (title.length > 160) {
      setFormError("Keep the title under 160 characters.");
      return;
    }
    if (!form.content.trim()) {
      setFormError("Write some content for this note.");
      return;
    }
    if (form.content.length > 50000) {
      setFormError("This note is too long. Keep it under 50,000 characters.");
      return;
    }

    const validChapterId =
      form.subject_id && form.chapter_id && formChapters.some((chapter) => chapter.id === form.chapter_id)
        ? form.chapter_id
        : null;

    const payload = {
      title,
      subject_id: form.subject_id || null,
      chapter_id: validChapterId,
      content: form.content.trim(),
    };

    setSaving(true);
    try {
      const supabase = createClient();
      if (editing) {
        const { error: updateError } = await supabase.from("notes").update(payload).eq("id", editing.id);
        if (updateError) throw updateError;
        toast("Note updated.");
      } else {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError || !user) throw new Error("Your session has expired. Please sign in again.");
        const { error: insertError } = await supabase
          .from("notes")
          .insert({ ...payload, user_id: user.id, source: "manual" });
        if (insertError) throw insertError;
        toast("Note saved.");
      }
      setModalOpen(false);
      setEditing(null);
      await loadData();
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not save this note."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase.from("notes").delete().eq("id", deleteTarget.id);
      if (deleteError) throw deleteError;
      setNotes((current) => current.filter((item) => item.id !== deleteTarget.id));
      setConfirmDelete(false);
      if (viewing?.id === deleteTarget.id) setViewing(null);
      if (editing?.id === deleteTarget.id) {
        setModalOpen(false);
        setEditing(null);
      }
      toast("Note deleted.");
    } catch (err) {
      toast(getErrorMessage(err, "Could not delete this note."), "error");
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  if (loading && notes.length === 0 && subjects.length === 0) return <PageSkeleton />;
  if (error && notes.length === 0 && subjects.length === 0) {
    return <ErrorPanel message={error} onRetry={() => void loadData()} />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Notes"
        title="Your study notebook, organized."
        description="Write notes by subject and chapter, search everything in seconds, and keep the best AI explanations close."
        actions={
          <>
            <Link href="/assistant" className="btn btn-secondary">
              <Sparkles className="h-4 w-4 text-accent" /> Generate with AI
            </Link>
            <button type="button" onClick={openNew} className="btn btn-primary">
              <Plus className="h-4 w-4" /> New note
            </button>
          </>
        }
      />

      {error && <ErrorBanner message={error} />}

      {/* Filters */}
      <div className="card animate-enter mb-4 flex flex-col gap-3 p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="input py-2.5 pl-10 pr-9 text-[13px]"
            placeholder="Search titles, content, subjects and chapters…"
            aria-label="Search notes"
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
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={subjectFilter}
            onChange={(event) => setSubjectFilter(event.target.value)}
            className="input py-2.5 text-xs sm:w-48"
            aria-label="Filter notes by subject"
          >
            <option value="all">All subjects ({notes.length})</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name} ({subjectsWithCounts.get(subject.id) ?? 0})
              </option>
            ))}
            <option value="none">Unfiled</option>
          </select>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="btn btn-secondary btn-sm">
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {filteredNotes.length === 0 ? (
        <section className="card animate-enter">
          {notes.length === 0 ? (
            <EmptyState
              icon={NotebookPen}
              title="Your notebook is empty"
              description="Write your first note, or ask the AI assistant to explain a topic and save the answer here."
              action={
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
                    <Plus className="h-3.5 w-3.5" /> Write your first note
                  </button>
                  <Link href="/assistant" className="btn btn-secondary btn-sm">
                    <Sparkles className="h-3.5 w-3.5 text-accent" /> Generate with AI
                  </Link>
                </div>
              }
              className="py-16"
            />
          ) : (
            <EmptyState
              icon={Search}
              title="No notes match your search"
              description="Try a shorter search term or choose a different subject filter."
              action={
                <button type="button" onClick={clearFilters} className="btn btn-secondary btn-sm">
                  <X className="h-3.5 w-3.5" /> Clear filters
                </button>
              }
              className="py-16"
            />
          )}
        </section>
      ) : (
        <>
          <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredNotes.map((note) => {
              const subject = note.subject_id ? subjectMap.get(note.subject_id) : null;
              const chapter = note.chapter_id ? chapterMap.get(note.chapter_id) : null;
              return (
                <article key={note.id} className="card card-hover group flex flex-col overflow-hidden">
                  <button type="button" onClick={() => setViewing(note)} className="flex flex-1 flex-col p-5 text-left">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        {subject ? (
                          <SubjectPill name={subject.name} color={subject.color} className="font-semibold" />
                        ) : (
                          <span className="text-[11px] font-semibold text-muted">Unfiled</span>
                        )}
                        {chapter && (
                          <>
                            <span className="h-1 w-1 rounded-full bg-muted/50" />
                            <span className="truncate text-[11px] text-muted">{chapter.title}</span>
                          </>
                        )}
                      </div>
                      {note.source === "ai" && (
                        <span className="chip shrink-0 border-violet-500/25 bg-violet-500/10 text-violet-500">
                          <Sparkles className="h-2.5 w-2.5" /> AI
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 line-clamp-2 text-[15px] font-extrabold leading-6 tracking-tight text-ink">
                      {note.title}
                    </h3>
                    <p className="mt-2 line-clamp-4 flex-1 text-[12px] leading-6 text-muted">
                      {noteSnippet(note.content)}
                    </p>

                    <div className="mt-4 flex items-center gap-2 text-[10px] font-semibold text-muted">
                      <FileText className="h-3 w-3" />
                      Updated {formatTimestamp(note.updated_at, "MMM d, yyyy")}
                      <span className="h-1 w-1 rounded-full bg-muted/50" />
                      {note.content.length.toLocaleString()} characters
                    </div>
                  </button>

                  <div className="flex items-center gap-1 border-t border-line bg-panel-2/40 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setViewing(note)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold text-ink-2 transition hover:bg-panel hover:text-ink"
                    >
                      <Eye className="h-3.5 w-3.5" /> Read
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold text-ink-2 transition hover:bg-panel hover:text-ink"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => askDelete(note)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-bold text-muted transition hover:bg-rose-500/10 hover:text-rose-500"
                      aria-label={`Delete ${note.title}`}
                      title="Delete note"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="mt-4 text-center text-[11px] font-medium text-muted">
            Showing {filteredNotes.length} of {notes.length} note{notes.length === 1 ? "" : "s"}
          </p>
        </>
      )}

      {/* Read modal */}
      <Modal
        open={viewing !== null}
        onClose={() => setViewing(null)}
        title={viewing?.title ?? "Note"}
        description={
          viewing
            ? `${viewing.subject_id ? subjectMap.get(viewing.subject_id)?.name ?? "Unfiled" : "Unfiled"}${
                viewing.chapter_id && chapterMap.get(viewing.chapter_id)
                  ? ` · ${chapterMap.get(viewing.chapter_id)?.title}`
                  : ""
              } · Updated ${formatTimestamp(viewing.updated_at, "MMM d, yyyy")}`
            : undefined
        }
        size="lg"
        footer={
          viewing ? (
            <>
              <button type="button" onClick={() => askDelete(viewing)} className="btn btn-danger sm:mr-auto">
                <Trash2 className="h-4 w-4" /> Delete
              </button>
              <button type="button" onClick={() => setViewing(null)} className="btn btn-secondary">
                Close
              </button>
              <button type="button" onClick={() => openEdit(viewing)} className="btn btn-primary">
                <Pencil className="h-4 w-4" /> Edit note
              </button>
            </>
          ) : undefined
        }
      >
        {viewing && (
          <div>
            {viewing.source === "ai" && (
              <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-[11px] font-bold text-violet-500">
                <Sparkles className="h-3 w-3" /> Saved from the AI assistant
              </div>
            )}
            {viewing.content.trim() ? (
              <Markdown content={viewing.content} />
            ) : (
              <p className="text-sm text-muted">This note has no content yet.</p>
            )}
          </div>
        )}
      </Modal>

      {/* Editor modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editing ? "Edit note" : "New note"}
        description={editing ? "Update your note. Markdown formatting such as ## headings and - lists is supported." : "Capture a class explanation, a summary or your own revision points."}
        size="lg"
        closeDisabled={saving}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} disabled={saving} className="btn btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className="btn btn-primary">
              {saving ? <Loader2 className="spinner h-4 w-4" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving ? "Saving…" : editing ? "Save changes" : "Save note"}
            </button>
          </>
        }
      >
        {formError && <ErrorBanner message={formError} />}
        <div className="space-y-4">
          <Labeled label="Title" htmlFor="note-title">
            <input
              id="note-title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              className="input"
              placeholder="e.g. Chapter 4 — Chemical bonding"
              maxLength={160}
            />
          </Labeled>

          <div className="grid gap-4 sm:grid-cols-2">
            <Labeled label="Subject" htmlFor="note-subject">
              <select
                id="note-subject"
                value={form.subject_id}
                onChange={(event) =>
                  setForm((current) => ({ ...current, subject_id: event.target.value, chapter_id: "" }))
                }
                className="input"
              >
                <option value="">No subject</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </Labeled>
            <Labeled label="Chapter" htmlFor="note-chapter">
              <select
                id="note-chapter"
                value={form.chapter_id}
                onChange={(event) => setForm((current) => ({ ...current, chapter_id: event.target.value }))}
                className="input"
                disabled={!form.subject_id || formChapters.length === 0}
              >
                <option value="">
                  {!form.subject_id
                    ? "Pick a subject first"
                    : formChapters.length === 0
                      ? "No chapters yet"
                      : "No specific chapter"}
                </option>
                {formChapters.map((chapter) => (
                  <option key={chapter.id} value={chapter.id}>
                    {chapter.title}
                  </option>
                ))}
              </select>
            </Labeled>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="label mb-0">Content</span>
              <div className="flex rounded-lg border border-line bg-panel-2 p-0.5">
                {(["write", "preview"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setEditorTab(tab)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-[11px] font-bold capitalize transition",
                      editorTab === tab ? "bg-panel text-ink shadow-sm" : "text-muted hover:text-ink",
                    )}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
            {editorTab === "write" ? (
              <>
                <textarea
                  id="note-content"
                  value={form.content}
                  onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))}
                  className="input min-h-[260px] resize-y font-mono text-[13px] leading-6"
                  placeholder={"Write your notes here…\n\n## Key idea\n- Point one\n- Point two\n\n**Bold** text and `code` are supported."}
                />
                <p className="mt-1.5 text-right text-[10px] font-medium text-muted">
                  {form.content.length.toLocaleString()} / 50,000 characters
                </p>
              </>
            ) : (
              <div className="min-h-[260px] rounded-xl border border-line bg-panel-2/40 p-4">
                {form.content.trim() ? (
                  <Markdown content={form.content} />
                ) : (
                  <p className="text-[13px] text-muted">Nothing to preview yet. Switch to Write and add some content.</p>
                )}
              </div>
            )}
          </div>
          {editing?.source === "ai" && (
            <p className="flex items-center gap-2 text-[11px] leading-5 text-muted">
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              This note was saved from the AI assistant. Editing keeps the AI label.
            </p>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => {
          setConfirmDelete(false);
          setDeleteTarget(null);
        }}
        onConfirm={handleDelete}
        title="Delete this note?"
        message={`“${deleteTarget?.title ?? "This note"}” will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete note"
        loading={deleting}
      />
    </div>
  );
}
