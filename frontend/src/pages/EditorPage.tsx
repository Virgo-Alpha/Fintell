import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, useBlocker, useNavigate, useParams } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, X } from "lucide-react";
import {
  postEditorSchema,
  publishPostSchema,
  type PostEditorFormValues,
} from "@/features/posts/schemas";
import {
  useCreatePost,
  usePostDetail,
  usePublishPost,
  useUnpublishPost,
  useUpdatePost,
} from "@/features/posts/hooks";
import { useAuth } from "@/features/auth/AuthContext";
import { applyServiceFieldErrors } from "@/lib/form-errors";
import { normalizeTags } from "@/lib/markdown";
import { isServiceError, type PostDetail } from "@/services";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { SafeMarkdown } from "@/components/SafeMarkdown";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StateBlock } from "@/components/StateBlocks";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const FIELDS = ["title", "content", "tags"] as const;

export default function EditorPage() {
  const params = useParams();
  const slug = params.slug;
  const isNew = !slug;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const existing = usePostDetail(slug);
  const create = useCreatePost();
  const update = useUpdatePost();
  const publish = usePublishPost();
  const unpublish = useUnpublishPost();

  const form = useForm<PostEditorFormValues>({
    resolver: zodResolver(postEditorSchema),
    defaultValues: { title: "", content: "", tags: [] },
  });
  const {
    register,
    control,
    handleSubmit,
    formState,
    watch,
    reset,
    setValue,
    getValues,
    setError,
    clearErrors,
  } = form;
  const isDirty = formState.isDirty;
  const [banner, setBanner] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [mobileTab, setMobileTab] = useState<"write" | "preview">("write");
  const [unpubOpen, setUnpubOpen] = useState(false);
  const allowNavigation = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty &&
      !allowNavigation.current &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  const initFor = useRef<string | null>(null);

  useEffect(() => {
    if (existing.data && initFor.current !== existing.data.slug) {
      initFor.current = existing.data.slug;
      reset({
        title: existing.data.title,
        content: existing.data.content,
        tags: existing.data.tags,
      });
    }
  }, [existing.data, reset]);

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const title = watch("title");
  const content = watch("content");
  const tags = watch("tags");
  const busy =
    create.isPending ||
    update.isPending ||
    publish.isPending ||
    unpublish.isPending;

  const addTags = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const current = getValues("tags");
    const merged = normalizeTags([...current, ...parts]);
    if (current.length + parts.length > 10 && merged.length >= 10) {
      setError("tags", {
        type: "manual",
        message: "You can add at most 10 tags.",
      });
    } else clearErrors("tags");
    setValue("tags", merged, { shouldDirty: true });
    setTagInput("");
  };
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTags(tagInput);
    } else if (e.key === "Backspace" && !tagInput && tags.length) {
      setValue("tags", tags.slice(0, -1), { shouldDirty: true });
    }
  };

  const persist = async (values: PostEditorFormValues): Promise<PostDetail> => {
    const payload = {
      title: values.title.trim(),
      content: values.content,
      tags: normalizeTags(values.tags),
    };
    const saved =
      isNew && !initFor.current
        ? await create.mutateAsync(payload)
        : await update.mutateAsync({ slug: initFor.current ?? slug!, payload });
    initFor.current = saved.slug;
    reset({ title: saved.title, content: saved.content, tags: saved.tags });
    return saved;
  };

  const goTo = (s: PostDetail, path: string) => {
    if (isNew || s.slug !== slug) {
      allowNavigation.current = true;
      navigate(path, { replace: true });
      allowNavigation.current = false;
    }
  };

  const onSave = handleSubmit(async (values) => {
    setBanner(null);
    try {
      const saved = await persist(values);
      toast({ title: isNew ? "Draft saved" : "Changes saved" });
      goTo(saved, `/posts/${saved.slug}/edit`);
    } catch (err) {
      setBanner(applyServiceFieldErrors(err, setError, FIELDS));
    }
  });

  const onPublish = async () => {
    setBanner(null);
    const values = getValues();
    const check = publishPostSchema.safeParse(values);
    if (!check.success) {
      for (const issue of check.error.issues) {
        const f = issue.path[0];
        if (f === "title" || f === "content" || f === "tags")
          setError(f, { type: "manual", message: issue.message });
      }
      setBanner("Please fix the highlighted fields before publishing.");
      return;
    }
    try {
      let target = initFor.current ?? slug;
      if (!target || isDirty) target = (await persist(values)).slug;
      const published = await publish.mutateAsync(target);
      reset({
        title: published.title,
        content: published.content,
        tags: published.tags,
      });
      toast({ title: "Published", description: "Your article is now live." });
      allowNavigation.current = true;
      navigate(`/posts/${published.slug}`);
      allowNavigation.current = false;
    } catch (err) {
      setBanner(applyServiceFieldErrors(err, setError, FIELDS));
    }
  };

  const onUnpublish = async () => {
    const target = initFor.current ?? slug;
    if (!target) return;
    try {
      await unpublish.mutateAsync(target);
      setUnpubOpen(false);
      toast({ title: "Moved back to drafts" });
    } catch (err) {
      setUnpubOpen(false);
      setBanner(err instanceof Error ? err.message : "Unpublish failed.");
    }
  };

  const leave = () => {
    navigate(slug ? `/posts/${slug}` : "/my-posts");
  };

  if (!isNew && existing.isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-5 py-14">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }
  if (!isNew && existing.isError) {
    const st = isServiceError(existing.error) ? existing.error.status : 0;
    return (
      <div className="px-5">
        <StateBlock
          eyebrow={
            st === 404 ? "Error 404" : st === 403 ? "Forbidden" : "Connection"
          }
          title={
            st === 404
              ? "There is nothing here to edit."
              : st === 403
                ? "You cannot edit this article."
                : "Could not load the article."
          }
          testId="state-editor-error"
        >
          {st === 0 && (
            <Button onClick={() => void existing.refetch()}>Retry</Button>
          )}
          <Button asChild variant="outline">
            <Link to="/my-posts">Go to My Posts</Link>
          </Button>
        </StateBlock>
      </div>
    );
  }
  if (
    !isNew &&
    existing.data &&
    user &&
    existing.data.author.username !== user.username
  ) {
    return (
      <div className="px-5">
        <StateBlock
          eyebrow="Forbidden"
          title="This is someone else's article."
          body="Only the author can edit it."
          testId="state-editor-forbidden"
        >
          <Button asChild variant="outline">
            <Link to={`/posts/${existing.data.slug}`}>Read it instead</Link>
          </Button>
        </StateBlock>
      </div>
    );
  }

  const status = existing.data?.status;
  const currentSlug = initFor.current ?? slug;
  const isPublished = status === "published";

  const preview = (
    <div className="min-h-[460px]">
      <h1 className="mb-8 font-display text-4xl font-medium leading-tight tracking-tight">
        {title || <span className="text-muted-foreground/60">Untitled</span>}
      </h1>
      {content.trim() ? (
        <SafeMarkdown content={content} />
      ) : (
        <p className="font-display italic text-muted-foreground">
          Preview appears as you write.
        </p>
      )}
    </div>
  );

  return (
    <form
      onSubmit={onSave}
      className="mx-auto max-w-6xl px-5 pb-20 pt-8 sm:px-8"
      noValidate
    >
      <div className="sticky top-16 z-30 -mx-5 mb-8 flex flex-wrap items-center gap-2 border-b bg-background/90 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <button
          type="button"
          onClick={leave}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          data-testid="button-cancel"
        >
          <ArrowLeft className="h-4 w-4" /> Cancel
        </button>
        <span
          className="ml-2 font-mono text-xs text-muted-foreground"
          data-testid="text-editor-status"
        >
          {status ? (isPublished ? "Published" : "Draft") : "New draft"}
          {isDirty ? " · unsaved changes" : ""}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          {currentSlug && (
            <Button asChild type="button" size="sm" variant="ghost">
              <Link
                to={`/posts/${currentSlug}`}
                data-testid="link-view-article"
              >
                View article
              </Link>
            </Button>
          )}
          {isPublished && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setUnpubOpen(true)}
              data-testid="button-unpublish"
            >
              Unpublish
            </Button>
          )}
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={busy}
            data-testid="button-save"
          >
            {create.isPending || update.isPending
              ? "Saving…"
              : isNew && !initFor.current
                ? "Save draft"
                : "Save changes"}
          </Button>
          {!isPublished && (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void onPublish()}
              data-testid="button-publish"
            >
              {publish.isPending ? "Publishing…" : "Publish"}
            </Button>
          )}
        </div>
      </div>

      {banner && (
        <div
          role="alert"
          className="mb-6 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          data-testid="text-editor-error"
        >
          {banner}
        </div>
      )}

      <div>
        <label htmlFor="post-title" className="sr-only">
          Title
        </label>
        <textarea
          id="post-title"
          rows={1}
          {...register("title")}
          placeholder="Title"
          aria-invalid={!!formState.errors.title || undefined}
          className="w-full resize-none overflow-hidden bg-transparent font-display text-4xl font-medium leading-tight tracking-tight outline-none placeholder:text-muted-foreground/50 sm:text-5xl [field-sizing:content]"
          data-testid="input-title"
        />
        <div className="mt-1 flex justify-between text-xs">
          <span className="text-destructive">
            {formState.errors.title?.message}
          </span>
          <span
            className={cn(
              "font-mono text-muted-foreground",
              title.length > 200 && "text-destructive",
            )}
            data-testid="text-title-count"
          >
            {title.length}/200
          </span>
        </div>
      </div>

      <div className="mt-4">
        <label
          htmlFor="post-tags"
          className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground"
        >
          Tags{" "}
          <span className="font-mono normal-case tracking-normal">
            ({tags.length}/10)
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-2 rounded-md border px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring">
          {tags.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-sm"
              data-testid={`chip-tag-${t}`}
            >
              {t}
              <button
                type="button"
                aria-label={`Remove tag ${t}`}
                onClick={() =>
                  setValue(
                    "tags",
                    tags.filter((x) => x !== t),
                    { shouldDirty: true },
                  )
                }
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <input
            id="post-tags"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={onTagKey}
            onBlur={() => tagInput && addTags(tagInput)}
            disabled={tags.length >= 10}
            placeholder={
              tags.length >= 10 ? "Tag limit reached" : "Add a tag, press Enter"
            }
            className="min-w-[10rem] flex-1 bg-transparent py-1 text-sm outline-none"
            data-testid="input-tags"
          />
        </div>
        {formState.errors.tags && (
          <p className="mt-1 text-xs text-destructive">
            {formState.errors.tags.message ?? "Invalid tags."}
          </p>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Editor mode"
        className="mt-8 flex gap-1 lg:hidden"
      >
        {(["write", "preview"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={mobileTab === t}
            onClick={() => setMobileTab(t)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm capitalize",
              mobileTab === t
                ? "bg-foreground text-background"
                : "text-muted-foreground",
            )}
            data-testid={`tab-${t}`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-10 lg:mt-8 lg:grid-cols-2">
        <div className={cn(mobileTab === "preview" && "hidden lg:block")}>
          <Controller
            control={control}
            name="content"
            render={({ field, fieldState }) => (
              <MarkdownEditor
                id="post-content"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={!!fieldState.error}
              />
            )}
          />
          <div className="mt-2 flex justify-between text-xs">
            <span className="text-destructive">
              {formState.errors.content?.message}
            </span>
            <span
              className={cn(
                "font-mono text-muted-foreground",
                content.length > 100_000 && "text-destructive",
              )}
              data-testid="text-content-count"
            >
              {content.length.toLocaleString()}/100,000
            </span>
          </div>
        </div>
        <div
          className={cn(
            "lg:border-l lg:pl-10",
            mobileTab === "write" && "hidden lg:block",
          )}
          aria-label="Preview"
        >
          <p className="mb-6 hidden font-mono text-xs uppercase tracking-[0.2em] text-primary lg:block">
            Preview
          </p>
          {preview}
        </div>
      </div>

      <ConfirmDialog
        open={blocker.state === "blocked"}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.();
        }}
        title="Discard unsaved changes?"
        description="You have edits that have not been saved. Leaving now will lose them."
        confirmLabel="Discard and leave"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => {
          reset(getValues());
          blocker.proceed?.();
        }}
      />
      <ConfirmDialog
        open={unpubOpen}
        onOpenChange={setUnpubOpen}
        title="Unpublish this article?"
        description="It will be hidden from readers and return to your drafts."
        confirmLabel="Unpublish"
        pending={unpublish.isPending}
        onConfirm={() => void onUnpublish()}
      />
    </form>
  );
}
