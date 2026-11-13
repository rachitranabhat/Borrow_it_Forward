import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
  CATEGORIES,
  LIMITS,
  MAX_DAYS_OPTIONS,
  NOT_ALLOWED_NOTE,
  PICKUP_SPOTS,
  type CategoryId,
} from "../../shared/constants.ts";
import { api, ApiError, errorMessage, type ItemInput } from "../api.ts";
import { PhotoPicker } from "../components/PhotoPicker.tsx";
import { Button, Chips, ErrorState, Field, FooterBar, Loading, Note, TopBar, useToast } from "../components/ui.tsx";
import { dayCount } from "../lib/format.ts";
import { useDraft, useMe, useRefreshAll, useScreen } from "../lib/hooks.ts";

interface FormValues {
  title: string;
  description: string;
  category: CategoryId | "";
  pickupSpot: string;
  maxDays: number;
  photoId: string | null;
}

const EMPTY: FormValues = { title: "", description: "", category: "", pickupSpot: "", maxDays: 3, photoId: null };

type Errors = Partial<Record<"title" | "category" | "pickupSpot" | "description" | "form", string>>;

/** Lists a new item, or edits an existing one when the route has an id. */
export function ItemForm() {
  const params = useParams();
  const editId = params.id ? Number(params.id) : null;
  useScreen(editId ? "Edit item" : "List an item");

  const existing = useQuery({
    queryKey: ["item", editId],
    queryFn: () => api.item(editId!),
    enabled: editId !== null,
  });

  if (editId !== null) {
    if (existing.isPending) {
      return (
        <div className="page">
          <TopBar title="" fallback="/my-items" />
          <Loading />
        </div>
      );
    }
    if (existing.isError || !existing.data.isMine) {
      return (
        <div className="page">
          <TopBar title="" fallback="/my-items" />
          <ErrorState message={existing.isError ? errorMessage(existing.error) : "Only the owner can edit this item."} />
        </div>
      );
    }
    const item = existing.data;
    return (
      <Form
        editId={editId}
        initial={{
          title: item.title,
          description: item.description,
          category: item.category,
          pickupSpot: item.pickupSpot,
          maxDays: item.maxDays,
          photoId: item.photoId,
        }}
      />
    );
  }
  return <Form editId={null} initial={EMPTY} />;
}

function Form({ editId, initial }: { editId: number | null; initial: FormValues }) {
  const navigate = useNavigate();
  const toast = useToast();
  const refreshAll = useRefreshAll();
  const me = useMe();
  const [search] = useSearchParams();
  // After a first listing made in order to borrow, go back to the item they wanted.
  const thenRaw = search.get("then");
  const then = thenRaw && /^\/items\/\d+$/.test(thenRaw) ? thenRaw : null;

  // A half-written listing survives an interruption (new listings only).
  const [values, setValues, clearDraft] = useDraft<FormValues>(editId ? `item-${editId}` : "new-item", initial);
  const [errors, setErrors] = useState<Errors>({});
  const [uploading, setUploading] = useState(false);
  const set = (patch: Partial<FormValues>) => setValues({ ...values, ...patch });
  const firstListing = editId === null && me.data?.listedCount === 0;

  const save = useMutation({
    mutationFn: (input: ItemInput) => (editId ? api.updateItem(editId, input) : api.createItem(input)),
    onSuccess: (item) => {
      clearDraft();
      refreshAll();
      if (editId) {
        toast.show("Changes saved.");
        navigate(`/items/${item.id}`, { replace: true });
      } else if (then) {
        toast.show(`${item.title} is listed. You can borrow now.`);
        navigate(then, { replace: true });
      } else {
        toast.show(firstListing ? `${item.title} is listed. You can now borrow from anyone.` : `${item.title} is listed.`);
        navigate(`/items/${item.id}`, { replace: true });
      }
    },
    onError: (error) => {
      const field = error instanceof ApiError ? error.field : undefined;
      if (field === "title" || field === "category" || field === "pickupSpot" || field === "description") {
        setErrors({ [field]: errorMessage(error) });
      } else {
        setErrors({ form: errorMessage(error) });
      }
    },
  });

  // Move to the first problem so it is not left off-screen.
  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      document.querySelector<HTMLElement>("[aria-invalid='true'], [data-form-error]")?.focus();
    }
  }, [errors]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = {};
    if (values.title.trim().length < 2) found.title = "Give your item a short name.";
    if (!values.category) found.category = "Choose a category.";
    if (!values.pickupSpot) found.pickupSpot = "Choose a pick-up spot.";
    setErrors(found);
    if (Object.keys(found).length > 0 || !values.category) return;
    save.mutate({ ...values, category: values.category });
  }

  return (
    <div className="page has-footer">
      <TopBar title="" fallback={editId ? `/items/${editId}` : "/my-items"} />
      <div className="stack">
        <h1>{editId ? "Edit item" : "List an item"}</h1>
        {editId ? null : (
          <p className="muted">
            {firstListing
              ? "Share something you rarely use. Listing one item lets you borrow from anyone."
              : "Share something you rarely use."}
          </p>
        )}
      </div>

      <form id="item-form" className="stack-l" onSubmit={submit} noValidate>
        {errors.form ? (
          <Note tone="alert" icon="alert">
            <span role="alert" tabIndex={-1} data-form-error>
              {errors.form}
            </span>
          </Note>
        ) : null}

        <Field label="What is it?" hint="A short name people would search for, like “Cordless drill”." error={errors.title}>
          {(props) => (
            <input
              {...props}
              className="input"
              maxLength={LIMITS.title}
              value={values.title}
              onChange={(e) => set({ title: e.target.value })}
            />
          )}
        </Field>

        <Field label="Category" error={errors.category}>
          {(props) => (
            <select
              {...props}
              className="select"
              value={values.category}
              onChange={(e) => set({ category: e.target.value as CategoryId })}
            >
              <option value="" disabled>
                Choose a category
              </option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field
          label="Description"
          optional
          hint="What's included and anything a borrower should know."
          error={errors.description}
        >
          {(props) => (
            <textarea
              {...props}
              className="textarea"
              maxLength={LIMITS.description}
              value={values.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          )}
        </Field>

        <PhotoPicker
          label="Photo"
          hint="Helps people recognise the item."
          photoId={values.photoId}
          onChange={(photoId) => set({ photoId })}
          onBusyChange={setUploading}
        />

        <Field
          label="Pick-up spot"
          hint="A public place on campus. You never need to share an address."
          error={errors.pickupSpot}
        >
          {(props) => (
            <select
              {...props}
              className="select"
              value={values.pickupSpot}
              onChange={(e) => set({ pickupSpot: e.target.value })}
            >
              <option value="" disabled>
                Choose a spot
              </option>
              {PICKUP_SPOTS.map((spot) => (
                <option key={spot}>{spot}</option>
              ))}
            </select>
          )}
        </Field>

        <Chips
          legend="Lend it for up to"
          name="maxDays"
          options={MAX_DAYS_OPTIONS.map((n) => ({ value: n, label: dayCount(n) }))}
          value={values.maxDays}
          onChange={(maxDays) => set({ maxDays })}
        />

        <Note tone="muted">
          You approve every request yourself. {NOT_ALLOWED_NOTE}
        </Note>
      </form>

      <FooterBar>
        <Button type="submit" form="item-form" block busy={save.isPending} disabled={uploading}>
          {uploading ? "Adding photo" : save.isPending ? "Saving" : editId ? "Save changes" : "List item"}
        </Button>
      </FooterBar>
    </div>
  );
}
