import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { CONDITIONS, LIMITS, type ConditionId } from "../../shared/constants.ts";
import type { CheckStage, ConditionCheck, Loan } from "../../shared/types.ts";
import { api, ApiError, errorMessage, photoUrl, type CheckInput, type LoanAction } from "../api.ts";
import { Icon } from "../components/Icon.tsx";
import { PhotoPicker } from "../components/PhotoPicker.tsx";
import {
  Button,
  ConfirmSheet,
  ErrorState,
  Field,
  FooterBar,
  Loading,
  Note,
  Sheet,
  Thumb,
  TopBar,
  useToast,
} from "../components/ui.tsx";
import { dayCount, dayRange, daysInclusive, friendlyTime, loanLook, possessive, times } from "../lib/format.ts";
import { useRefreshAll, useScreen } from "../lib/hooks.ts";

type Dialog = "pickup" | "return" | "confirm-return" | "decline" | "cancel" | null;

const DONE_MESSAGE: Record<LoanAction, string> = {
  approve: "Approved. They've been told.",
  decline: "Request declined.",
  cancel: "Cancelled.",
  pickup: "Pick-up confirmed. Enjoy!",
  return: "Marked as returned.",
  "confirm-return": "All done. Your item is available again.",
};

export function LoanDetail() {
  const id = Number(useParams().id);
  const client = useQueryClient();
  const toast = useToast();
  const refreshAll = useRefreshAll();
  const [dialog, setDialog] = useState<Dialog>(null);

  const loan = useQuery({
    queryKey: ["loan", id],
    queryFn: () => api.loan(id),
    // Keep watching while the other person may still act.
    refetchInterval: (query) =>
      ["completed", "declined", "cancelled"].includes(query.state.data?.status ?? "") ? false : 3000,
  });
  useScreen(loan.data ? loan.data.item.title : "Request");

  const act = useMutation({
    mutationFn: ({ action, body }: { action: LoanAction; body?: unknown }) => api.loanAction(id, action, body),
    onSuccess: (updated, { action }) => {
      client.setQueryData(["loan", id], updated);
      refreshAll();
      setDialog(null);
      toast.show(DONE_MESSAGE[action]);
    },
    onError: (error) => {
      // Usually: the other person acted first. Show the current state and say so.
      setDialog(null);
      refreshAll();
      toast.show(errorMessage(error), { error: true });
    },
  });

  if (loan.isPending) {
    return (
      <div className="page">
        <TopBar title="" fallback="/activity" />
        <Loading label="Loading request" />
      </div>
    );
  }
  if (loan.isError) {
    const gone = loan.error instanceof ApiError && loan.error.status === 404;
    return (
      <div className="page">
        <TopBar title="" fallback="/activity" />
        <ErrorState
          message={gone ? "This request isn't available to you." : errorMessage(loan.error)}
          onRetry={gone ? undefined : () => void loan.refetch()}
        />
      </div>
    );
  }

  const data = loan.data;
  const lender = data.role === "lender";
  const other = lender ? data.borrower.firstName : data.owner.firstName;
  const busy = act.isPending;
  const run = (action: LoanAction, body?: unknown) => act.mutate({ action, body });
  const pickupCheck = data.checks.find((check) => check.stage === "pickup");

  return (
    <div className="page has-footer">
      <TopBar title={data.item.title} fallback="/activity" />

      <Link to={`/items/${data.item.id}`} className="row" style={{ textDecoration: "none", color: "inherit" }}>
        <Thumb photoId={data.item.photoId} category={data.item.category} />
        <div className="grow">
          <h1 style={{ fontSize: "var(--text-title)" }}>{data.item.title}</h1>
          <div className="row-sub">
            {lender ? `Your item · requested by ${other}` : `${possessive(other)} item`}
          </div>
        </div>
      </Link>

      <StatusBanner loan={data} />

      {data.status === "requested" && !lender ? (
        <p className="caption">Sample members usually reply within a few seconds.</p>
      ) : null}

      {lender && data.status === "requested" ? <BorrowerCard loan={data} /> : null}

      {data.message ? (
        <section className="stack" aria-label="Note">
          <h3 className="section-title">Note from {data.borrower.firstName}</h3>
          <div className="card">{data.message}</div>
        </section>
      ) : null}

      <div className="card">
        <dl className="detail-list">
          <div>
              <dt>
                <Icon name="calendar" size={20} />
                {data.status === "requested" ? "Requested days" : "Borrowing days"}
              </dt>
              <dd>
                {dayRange(data.startDate, data.endDate)} ({dayCount(daysInclusive(data.startDate, data.endDate))})
              </dd>
            </div>
          <div>
              <dt>
                <Icon name="pin" size={20} />
                Pick up and return at
              </dt>
              <dd>{data.item.pickupSpot}</dd>
            </div>
          <div>
              <dt>
                <Icon name="user" size={20} />
                {lender ? "Borrower" : "Owner"}
              </dt>
              <dd>
                {other} · {lender ? data.borrower.area : data.owner.area}
              </dd>
            </div>
        </dl>
      </div>

      {["declined", "cancelled"].includes(data.status) ? null : (
        <section className="stack" aria-label="Progress">
          <h3 className="section-title">Progress</h3>
          <div className="card">
            <Steps loan={data} />
          </div>
        </section>
      )}

      {data.checks.length > 0 ? (
        <section className="stack" aria-label="Condition checks">
          <h3 className="section-title">Condition checks</h3>
          <ul className="list">
            {data.checks.map((check) => (
              <li key={check.stage} className="list-row" style={{ cursor: "default", alignItems: "flex-start" }}>
                {check.photoId ? (
                  <a href={photoUrl(check.photoId)} target="_blank" rel="noreferrer" aria-label="Open condition photo">
                    <div className="thumb">
                      <img src={photoUrl(check.photoId)} alt={`Condition photo at ${CHECK_TITLE[check.stage].toLowerCase()}`} />
                    </div>
                  </a>
                ) : null}
                <div className="grow">
                  <div className="row-title">
                    {CHECK_TITLE[check.stage]}: {CONDITIONS.find((c) => c.id === check.condition)?.label}
                  </div>
                  <div className="row-sub">
                    {check.byFirstName} · {friendlyTime(check.createdAt)}
                  </div>
                  {check.note ? <p className="small" style={{ marginTop: 4 }}>{check.note}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Secondary, reversible-only-by-asking-again actions sit away from the primary button. */}
      {!lender && (data.status === "requested" || data.status === "approved") ? (
        <Button variant="danger-quiet" onClick={() => setDialog("cancel")}>
          Cancel this request
        </Button>
      ) : null}
      {lender && data.status === "approved" ? (
        <Button variant="danger-quiet" onClick={() => setDialog("cancel")}>
          I can't lend it after all
        </Button>
      ) : null}

      {/* One primary action per state, in the same place every time. */}
      {lender && data.status === "requested" ? (
        <FooterBar>
          <Button variant="secondary" onClick={() => setDialog("decline")}>
            Decline
          </Button>
          <Button busy={busy} onClick={() => run("approve")}>
            Approve
          </Button>
        </FooterBar>
      ) : null}
      {!lender && data.status === "approved" ? (
        <FooterBar>
          <Button onClick={() => setDialog("pickup")}>I've picked it up</Button>
        </FooterBar>
      ) : null}
      {!lender && data.status === "on_loan" ? (
        <FooterBar>
          <Button onClick={() => setDialog("return")}>I've returned it</Button>
        </FooterBar>
      ) : null}
      {lender && (data.status === "return_pending" || data.status === "on_loan") ? (
        <FooterBar>
          <Button variant={data.status === "on_loan" ? "secondary" : "primary"} onClick={() => setDialog("confirm-return")}>
            I have it back
          </Button>
        </FooterBar>
      ) : null}
      {["completed", "declined", "cancelled"].includes(data.status) && !lender ? (
        <FooterBar>
          <Link to="/" className="btn btn-secondary">
            Browse items
          </Link>
        </FooterBar>
      ) : null}

      <CheckSheet
        open={dialog === "pickup"}
        title="Confirm pick-up"
        intro={`Look the ${data.item.title} over with ${other} before you take it.`}
        submitLabel="Confirm pick-up"
        busy={busy}
        onSubmit={(check) => run("pickup", check)}
        onClose={() => setDialog(null)}
      />
      <CheckSheet
        open={dialog === "return"}
        title="Return item"
        intro={`Hand the ${data.item.title} back to ${other} at ${data.item.pickupSpot}.`}
        submitLabel="Mark as returned"
        sameAs={pickupCheck}
        busy={busy}
        onSubmit={(check) => run("return", check)}
        onClose={() => setDialog(null)}
      />
      <CheckSheet
        open={dialog === "confirm-return"}
        title="Confirm it's back"
        intro={`Check your ${data.item.title} now that ${other} has returned it.`}
        submitLabel="Confirm I have it back"
        sameAs={pickupCheck}
        busy={busy}
        onSubmit={(check) => run("confirm-return", check)}
        onClose={() => setDialog(null)}
      />
      <DeclineSheet
        open={dialog === "decline"}
        name={other}
        busy={busy}
        onSubmit={(reason) => run("decline", { reason })}
        onClose={() => setDialog(null)}
      />
      <ConfirmSheet
        open={dialog === "cancel"}
        title={lender ? "Cancel this borrow?" : "Cancel your request?"}
        body={
          lender
            ? `${other} will be told you can't lend the ${data.item.title} after all.`
            : `${other} will be told you no longer need the ${data.item.title}. You can ask again later.`
        }
        confirmLabel={lender ? "Cancel the borrow" : "Cancel request"}
        cancelLabel={lender ? "Keep lending it" : "Keep request"}
        danger
        busy={busy}
        onConfirm={() => run("cancel")}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}

const CHECK_TITLE: Record<CheckStage, string> = {
  pickup: "At pick-up",
  return: "At return",
  received: "Back with owner",
};

/**
 * Where the loan stands and what happens next. When the status changes while
 * the person is watching (the other side acted), the banner is re-announced to
 * screen readers and briefly re-animated so the change is noticed.
 */
function StatusBanner({ loan }: { loan: Loan }) {
  const look = loanLook(loan);
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef(loan.status);
  useEffect(() => {
    if (previous.current !== loan.status) {
      previous.current = loan.status;
      ref.current?.animate([{ transform: "scale(0.97)", opacity: 0.6 }, { transform: "scale(1)", opacity: 1 }], {
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320,
        easing: "ease-out",
      });
    }
  }, [loan.status]);

  return (
    <div ref={ref} className={`banner tone-${look.tone}`} role="status" aria-live="polite">
      <Icon name={look.icon} size={26} />
      <div className="grow">
        <h2>{look.headline}</h2>
        {look.next ? <p>{look.next}</p> : null}
      </div>
    </div>
  );
}

/** What an owner needs to decide: who is asking and how they have behaved so far. */
function BorrowerCard({ loan }: { loan: Loan }) {
  const b = loan.borrower;
  const outstanding = b.borrowedCount - b.returnedCount;
  return (
    <section className="stack" aria-label="About the borrower">
      <h3 className="section-title">About {b.firstName}</h3>
      <div className="card stack">
        <div className="row">
          <div className="chain-dot">
            <Icon name="user" size={22} />
          </div>
          <div className="grow">
            <div className="row-title">{b.firstName}</div>
            <div className="row-sub">{b.area}</div>
          </div>
        </div>
        <ul className="stack small" style={{ listStyle: "none", margin: 0, padding: 0, gap: 6 }}>
          <li className="row" style={{ gap: 8 }}>
            <Icon name="box" size={18} />
            {b.listedTitles.length > 0
              ? `Shares: ${b.listedTitles.join(", ")}${b.listedCount > b.listedTitles.length ? ` and ${b.listedCount - b.listedTitles.length} more` : ""}`
              : "Isn't sharing anything right now"}
          </li>
          <li className="row" style={{ gap: 8 }}>
            <Icon name="clock" size={18} />
            {/* This request is one of their open borrows, so leave it out of the count. */}
            {b.openBorrowCount <= 1 ? "Not borrowing anything else right now" : `Also borrowing ${b.openBorrowCount - 1} other ${b.openBorrowCount - 1 === 1 ? "item" : "items"} right now`}
          </li>
          <li className="row" style={{ gap: 8 }}>
            <Icon name="check-circle" size={18} />
            {b.borrowedCount === 0
              ? "Hasn't borrowed before"
              : `Borrowed ${times(b.borrowedCount)}, returned ${outstanding === 0 ? "every time" : times(b.returnedCount)}`}
          </li>
          <li className="row" style={{ gap: 8 }}>
            <Icon name="arrow-up-right" size={18} />
            {b.lentCount === 0 ? "Hasn't lent yet" : `Has lent to others ${times(b.lentCount)}`}
          </li>
        </ul>
      </div>
    </section>
  );
}

const STEPS = [
  { key: "requested", label: "Requested" },
  { key: "approved", label: "Approved" },
  { key: "picked", label: "Picked up" },
  { key: "returned", label: "Handed back" },
  { key: "done", label: "Owner has it back" },
] as const;

/** The whole journey at a glance, so nobody has to remember what comes next. */
function Steps({ loan }: { loan: Loan }) {
  const reached: Record<(typeof STEPS)[number]["key"], string | null> = {
    requested: loan.requestedAt,
    approved: loan.decidedAt,
    picked: loan.pickedUpAt,
    returned: loan.returnedAt,
    done: loan.completedAt,
  };
  const firstOpen = STEPS.findIndex((step) => !reached[step.key]);
  return (
    <ol className="steps">
      {STEPS.map((step, index) => {
        const time = reached[step.key];
        const state = time ? "done" : index === firstOpen ? "current" : "todo";
        return (
          <li key={step.key} data-state={state} aria-current={state === "current" ? "step" : undefined}>
            <span className="step-dot">{state === "done" ? <Icon name="check" size={14} /> : null}</span>
            <span>
              {step.label}
              <span className="sr-only">{state === "done" ? " (done)" : state === "current" ? " (next)" : " (not yet)"}</span>
              {time ? <span className="step-time">{friendlyTime(time)}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The condition check used at pick-up, at return and when the owner has the item back. */
function CheckSheet({
  open,
  title,
  intro,
  submitLabel,
  sameAs,
  busy,
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  intro: string;
  submitLabel: string;
  /** The pick-up check, so an unchanged item can be confirmed in one tap (P05 found re-answering redundant). */
  sameAs?: ConditionCheck;
  busy: boolean;
  onSubmit: (check: CheckInput) => void;
  onClose: () => void;
}) {
  const [condition, setCondition] = useState<ConditionId | null>(null);
  const [note, setNote] = useState("");
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!condition) {
      setError("Choose how the item looks.");
      return;
    }
    if (condition === "problem" && !note.trim()) {
      setError("Add a short note about the problem, so you both have a record.");
      return;
    }
    setError("");
    onSubmit({ condition, note, photoId });
  }

  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <form className="stack-l" onSubmit={submit} noValidate>
        <p className="muted">{intro}</p>
        {sameAs && sameAs.condition !== "problem" ? (
          <div className="stack">
            <Button
              variant="secondary"
              block
              busy={busy}
              disabled={uploading}
              onClick={() => onSubmit({ condition: sameAs.condition, note: "Same as at pick-up.", photoId: null })}
            >
              Same as at pick-up ({CONDITIONS.find((c) => c.id === sameAs.condition)?.label})
            </Button>
            <p className="caption">Or describe any change below.</p>
          </div>
        ) : null}
        <fieldset className="field">
          <legend>{sameAs && sameAs.condition !== "problem" ? "Has anything changed?" : "How does it look?"}</legend>
          <div className="options">
            {CONDITIONS.map((option) => (
              <label key={option.id} className="option">
                <input
                  type="radio"
                  name="condition"
                  checked={condition === option.id}
                  onChange={() => {
                    setCondition(option.id);
                    setError("");
                  }}
                />
                <span>
                  <strong>{option.label}</strong>
                  <span className="small muted">{option.hint}</span>
                </span>
              </label>
            ))}
          </div>
          {error ? (
            <span className="error" role="alert">
              <Icon name="alert" size={16} />
              {error}
            </span>
          ) : null}
        </fieldset>
        <Field label="Note" optional={condition !== "problem"} hint="Marks, missing parts, anything worth remembering.">
          {(props) => (
            <textarea
              {...props}
              className="textarea"
              maxLength={LIMITS.note}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </Field>
        <PhotoPicker
          label="Condition photo"
          hint="A quick photo protects you both. Optional in this prototype."
          photoId={photoId}
          onChange={setPhotoId}
          onBusyChange={setUploading}
        />
        <Button type="submit" block busy={busy} disabled={uploading}>
          {uploading ? "Adding photo" : submitLabel}
        </Button>
      </form>
    </Sheet>
  );
}

function DeclineSheet({
  open,
  name,
  busy,
  onSubmit,
  onClose,
}: {
  open: boolean;
  name: string;
  busy: boolean;
  onSubmit: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Sheet open={open} title="Decline this request?" onClose={onClose}>
      <form
        className="stack-l"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(reason);
        }}
      >
        <Note>It's fine to say no. {name} will be told and can look for another item.</Note>
        <Field label={`Message to ${name}`} optional hint="For example, 'I need it that weekend.'">
          {(props) => (
            <textarea
              {...props}
              className="textarea"
              maxLength={LIMITS.note}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        <div className="stack">
          <Button type="submit" variant="danger" block busy={busy}>
            Decline request
          </Button>
          <Button variant="secondary" block onClick={onClose}>
            Go back
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
