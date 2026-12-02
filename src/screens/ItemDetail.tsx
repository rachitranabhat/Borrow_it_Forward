import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { categoryLabel, LIMITS, MAX_ADVANCE_DAYS, MAX_OPEN_BORROWS } from "../../shared/constants.ts";
import type { ItemDetail as Item, Me } from "../../shared/types.ts";
import { api, ApiError, errorMessage } from "../api.ts";
import { Icon } from "../components/Icon.tsx";
import {
  Button,
  ButtonLink,
  ConfirmSheet,
  ErrorState,
  Field,
  FooterBar,
  Loading,
  Note,
  Pill,
  Sheet,
  Thumb,
  TopBar,
  useToast,
} from "../components/ui.tsx";
import {
  addDays,
  availabilityLook,
  dayCount,
  dayRange,
  daysInclusive,
  friendlyDay,
  localDate,
  times,
} from "../lib/format.ts";
import { useRefreshAll, useScreen } from "../lib/hooks.ts";

export function ItemDetail({ me }: { me: Me }) {
  const id = Number(useParams().id);
  const item = useQuery({
    queryKey: ["item", id],
    queryFn: () => api.item(id),
    refetchInterval: 10_000,
  });
  useScreen(item.data?.title ?? "Item");

  if (item.isPending) {
    return (
      <div className="page">
        <TopBar title="" fallback="/" />
        <Loading label="Loading item" />
      </div>
    );
  }
  if (item.isError) {
    const gone = item.error instanceof ApiError && item.error.status === 404;
    return (
      <div className="page">
        <TopBar title="" fallback="/" />
        <ErrorState
          message={gone ? "This item is no longer listed." : errorMessage(item.error)}
          onRetry={gone ? undefined : () => void item.refetch()}
        />
      </div>
    );
  }
  return <ItemView item={item.data} me={me} />;
}

function ItemView({ item, me }: { item: Item; me: Me }) {
  const [requesting, setRequesting] = useState(false);
  const owner = item.ownerProfile;

  return (
    <div className="page has-footer">
      <TopBar title={item.title} fallback="/" />
      <Thumb photoId={item.photoId} category={item.category} hero alt={`Photo of ${item.title}`} />

      <div className="stack">
        <div>
          <Pill look={availabilityLook(item.availability)} />
        </div>
        <h1>{item.title}</h1>
        {item.description ? <p>{item.description}</p> : null}
      </div>

      {/* Whether I can borrow this, and if not why, comes before the details. */}
      {item.isMine ? null : <BorrowerFooter item={item} me={me} onRequest={() => setRequesting(true)} />}

      <div className="card">
        <dl className="detail-list">
          <div>
              <dt>
                <Icon name="calendar" size={20} />
                Borrow for
              </dt>
              <dd>Up to {dayCount(item.maxDays)}</dd>
            </div>
          <div>
              <dt>
                <Icon name="pin" size={20} />
                Pick up and return at
              </dt>
              <dd>{item.pickupSpot}</dd>
            </div>
          <div>
              <dt>
                <Icon name={item.category} size={20} />
                Category
              </dt>
              <dd>{categoryLabel(item.category)}</dd>
            </div>
          {item.bookedRanges.length > 0 ? (
            <div>
              <dt>
                <Icon name="clock" size={20} />
                Already booked
              </dt>
                <dd>{item.bookedRanges.map((r) => dayRange(r.startDate, r.endDate)).join(", ")}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      {item.isMine ? null : (
        <section className="stack" aria-label="Owner">
          <h3 className="section-title">Lent by</h3>
          <div className="card row">
            <div className="chain-dot">
              <Icon name="user" size={22} />
            </div>
            <div className="grow">
              <div className="row-title">{owner.firstName}</div>
              <div className="row-sub">{owner.area}</div>
              <div className="caption" style={{ marginTop: 4 }}>
                {owner.lentCount > 0 ? `Has lent items ${times(owner.lentCount)}` : "New to lending"} ·{" "}
                {owner.listedCount === 1 ? "1 item listed" : `${owner.listedCount} items listed`}
              </div>
            </div>
          </div>
        </section>
      )}

      {item.isMine ? <OwnerPanel item={item} /> : null}

      <RequestSheet item={item} open={requesting} onClose={() => setRequesting(false)} />
    </div>
  );
}

/** The one primary action for a borrower, or the reason it is not available and what to do about it. */
function BorrowerFooter({ item, me, onRequest }: { item: Item; me: Me; onRequest: () => void }) {
  const blocked = item.request.blockedBy;

  if (blocked === "already_requested" && item.myOpenLoanId) {
    return (
      <>
        <Note tone="good" icon="check-circle">
          You've asked to borrow this item.
        </Note>
        <FooterBar>
          <ButtonLink to={`/loans/${item.myOpenLoanId}`} block>
            View your request
          </ButtonLink>
        </FooterBar>
      </>
    );
  }

  if (blocked === "need_listing") {
    return (
      <>
        <div className="card stack tone-wait" style={{ borderColor: "transparent" }}>
          <div className="row" style={{ alignItems: "flex-start" }}>
            <Icon name="forward" />
            <div className="grow">
              <strong>List one item of your own first</strong>
              <p className="small" style={{ marginTop: 4 }}>
                Borrow It Forward works because everyone adds something to the pool, so it doesn't run dry when people
                only borrow. List one item and you can borrow from anyone. You won't owe {item.owner.firstName} anything
                in return. Owners see what you share before they say yes.
              </p>
            </div>
          </div>
        </div>
        <FooterBar>
          <ButtonLink to={`/my-items/new?then=${encodeURIComponent(`/items/${item.id}`)}`} block icon="plus">
            List an item to borrow
          </ButtonLink>
        </FooterBar>
      </>
    );
  }

  if (blocked === "too_many_open") {
    return (
      <>
        <Note tone="wait" icon="info">
          You have {me.openBorrowCount} borrows open, which is the limit of {MAX_OPEN_BORROWS}. Return or cancel one to
          ask for this.
        </Note>
        <FooterBar>
          <ButtonLink to="/activity" variant="secondary" block>
            See your borrows
          </ButtonLink>
        </FooterBar>
      </>
    );
  }

  if (blocked === "not_listed") {
    return (
      <Note tone="muted" icon="pause">
        {item.owner.firstName} isn't lending this at the moment.
      </Note>
    );
  }

  return (
    <FooterBar>
      <Button block onClick={onRequest}>
        Request to borrow
      </Button>
    </FooterBar>
  );
}

function RequestSheet({ item, open, onClose }: { item: Item; open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const refreshAll = useRefreshAll();
  const today = localDate();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{ startDate?: string; endDate?: string; form?: string }>({});

  const lastAllowedEnd = addDays(startDate, item.maxDays - 1);
  const days = startDate && endDate && endDate >= startDate ? daysInclusive(startDate, endDate) : 0;
  const clash = item.bookedRanges.find((r) => r.startDate <= endDate && startDate <= r.endDate);

  const send = useMutation({
    mutationFn: api.requestLoan,
    onSuccess: (loan) => {
      refreshAll();
      toast.show(`Request sent to ${item.owner.firstName}.`);
      navigate(`/loans/${loan.id}`);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "already_requested" && typeof error.details.loanId === "number") {
        // The first tap got through; take the person to that request.
        refreshAll();
        navigate(`/loans/${error.details.loanId}`);
        return;
      }
      const field = error instanceof ApiError ? error.field : undefined;
      if (field === "startDate" || field === "endDate") setErrors({ [field]: errorMessage(error) });
      else setErrors({ form: errorMessage(error) });
      refreshAll();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!startDate) found.startDate = "Choose a pick-up day.";
    else if (startDate < today) found.startDate = "The pick-up day can't be in the past.";
    if (!endDate) found.endDate = "Choose a return day.";
    else if (startDate && endDate < startDate) found.endDate = "The return day can't be before the pick-up day.";
    else if (startDate && endDate > lastAllowedEnd) {
      found.endDate = `${item.owner.firstName} lends this for up to ${dayCount(item.maxDays)}.`;
    }
    if (!found.startDate && !found.endDate && clash) {
      found.startDate = `Already booked ${dayRange(clash.startDate, clash.endDate)}. Try other days.`;
    }
    setErrors(found);
    if (Object.keys(found).length === 0) send.mutate({ itemId: item.id, startDate, endDate, message });
  }

  return (
    <Sheet open={open} title={`Borrow ${item.title}`} onClose={onClose}>
      <form className="stack-l" onSubmit={submit} noValidate>
        {errors.form ? (
          <Note tone="alert" icon="alert">
            <span role="alert">{errors.form}</span>
          </Note>
        ) : null}
        <Field label="Pick-up day" error={errors.startDate}>
          {(props) => (
            <input
              {...props}
              className="input"
              type="date"
              min={today}
              max={addDays(today, MAX_ADVANCE_DAYS)}
              value={startDate}
              onChange={(e) => {
                const next = e.target.value;
                setStartDate(next);
                // Keep the return day valid as the pick-up day moves.
                if (next && (endDate < next || endDate > addDays(next, item.maxDays - 1))) setEndDate(next);
              }}
            />
          )}
        </Field>
        <Field
          label="Return day"
          hint={`Up to ${dayCount(item.maxDays)}${startDate ? `: ${friendlyDay(lastAllowedEnd).toLowerCase()} at the latest` : ""}.`}
          error={errors.endDate}
        >
          {(props) => (
            <input
              {...props}
              className="input"
              type="date"
              min={startDate || today}
              max={startDate ? lastAllowedEnd : undefined}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          )}
        </Field>
        <Field label={`Note to ${item.owner.firstName}`} optional hint="For example, what you need it for.">
          {(props) => (
            <textarea
              {...props}
              className="textarea"
              maxLength={LIMITS.message}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          )}
        </Field>

        <div className="card">
          <dl className="detail-list">
            <div>
              <dt>
                <Icon name="calendar" size={20} />
                You're asking for
              </dt>
                <dd>
                  {days > 0 ? `${dayRange(startDate, endDate)} (${dayCount(days)})` : "Choose your days"}
                </dd>
            </div>
            <div>
              <dt>
                <Icon name="pin" size={20} />
                Pick up and return at
              </dt>
                <dd>{item.pickupSpot}</dd>
            </div>
          </dl>
        </div>

        <Button type="submit" block busy={send.isPending}>
          {send.isPending ? "Sending" : "Send request"}
        </Button>
        <p className="caption" style={{ textAlign: "center" }}>
          {item.owner.firstName} decides whether to lend. You can cancel any time before pick-up.
        </p>
      </form>
    </Sheet>
  );
}

/** What the owner sees on their own item: its tag, edit, pause and remove. */
function OwnerPanel({ item }: { item: Item }) {
  const navigate = useNavigate();
  const toast = useToast();
  const refreshAll = useRefreshAll();
  const [confirm, setConfirm] = useState<"pause" | "remove" | null>(null);

  const setStatus = useMutation({
    mutationFn: (status: "listed" | "paused" | "removed") => api.setItemStatus(item.id, status),
    onSuccess: (_data, status) => {
      refreshAll();
      setConfirm(null);
      if (status === "removed") {
        toast.show(`${item.title} was removed.`);
        navigate("/my-items", { replace: true });
      } else {
        toast.show(status === "paused" ? "Paused. Nobody can request it for now." : "Available again.");
      }
    },
    onError: (error) => {
      setConfirm(null);
      toast.show(errorMessage(error), { error: true });
    },
  });

  const pending = item.pendingRequestCount ?? 0;

  return (
    <>
      <Note tone="muted" icon="box">
        This is your item. {item.timesLent > 0 ? `It has been borrowed ${times(item.timesLent)}.` : "Nobody has borrowed it yet."}
      </Note>
      {pending > 0 ? (
        <ButtonLink to="/activity?view=lending" block icon="bell">
          {pending === 1 ? "1 request waiting for you" : `${pending} requests waiting for you`}
        </ButtonLink>
      ) : null}
      <ul className="list">
        <li>
          <button type="button" className="list-row" style={{ minHeight: 56 }} onClick={() => navigate(`/items/${item.id}/edit`)}>
            <Icon name="edit" />
            <span className="grow row-title">Edit details</span>
            <span className="chev"><Icon name="chevron-right" size={20} /></span>
          </button>
        </li>
        <li>
          <button type="button" className="list-row" style={{ minHeight: 56 }} onClick={() => navigate(`/items/${item.id}/tag`)}>
            <Icon name="qr" />
            <span className="grow row-title">Item tag and QR code</span>
            <span className="chev"><Icon name="chevron-right" size={20} /></span>
          </button>
        </li>
        <li>
          {item.status === "paused" ? (
            <button type="button" className="list-row" style={{ minHeight: 56 }} onClick={() => setStatus.mutate("listed")}>
              <Icon name="play" />
              <span className="grow row-title">Make available again</span>
            </button>
          ) : (
            <button type="button" className="list-row" style={{ minHeight: 56 }} onClick={() => setConfirm("pause")}>
              <Icon name="pause" />
              <span className="grow">
                <span className="row-title" style={{ display: "block" }}>Pause lending</span>
                <span className="row-sub">Hide it from new requests for a while</span>
              </span>
            </button>
          )}
        </li>
      </ul>
      <Button variant="danger-quiet" icon="trash" onClick={() => setConfirm("remove")}>
        Remove this item
      </Button>

      <ConfirmSheet
        open={confirm === "pause"}
        title="Pause lending?"
        body={
          pending > 0
            ? `Nobody will be able to request your ${item.title}, and the ${pending === 1 ? "request" : `${pending} requests`} waiting for your reply will be declined. You can make it available again at any time.`
            : `Nobody will be able to request your ${item.title} until you make it available again.`
        }
        confirmLabel="Pause lending"
        cancelLabel="Keep lending"
        busy={setStatus.isPending}
        onConfirm={() => setStatus.mutate("paused")}
        onClose={() => setConfirm(null)}
      />
      <ConfirmSheet
        open={confirm === "remove"}
        title={`Remove ${item.title}?`}
        body="It will disappear from Browse and can't be brought back. Its past borrowing history stays in your activity."
        confirmLabel="Remove item"
        cancelLabel="Keep item"
        danger
        busy={setStatus.isPending}
        onConfirm={() => setStatus.mutate("removed")}
        onClose={() => setConfirm(null)}
      />
    </>
  );
}
