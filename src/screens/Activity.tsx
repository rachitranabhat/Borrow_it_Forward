import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router";
import type { Loan, Notice } from "../../shared/types.ts";
import { api, errorMessage } from "../api.ts";
import { Icon } from "../components/Icon.tsx";
import { ButtonLink, EmptyState, ErrorState, ListSkeleton, Pill, Segmented, Thumb } from "../components/ui.tsx";
import { dayRange, friendlyTime, loanLook } from "../lib/format.ts";
import { useScreen } from "../lib/hooks.ts";

type View = "borrowing" | "lending" | "updates";

export function Activity() {
  useScreen("Activity");
  const [params, setParams] = useSearchParams();
  const view = (["borrowing", "lending", "updates"].includes(params.get("view") ?? "")
    ? params.get("view")
    : "borrowing") as View;
  const summary = useQuery({ queryKey: ["summary"], queryFn: api.summary, refetchInterval: 4000 });

  return (
    <div className="page has-tabbar">
      <div className="page-head">
        <h1>Activity</h1>
      </div>
      <Segmented
        label="Activity"
        value={view}
        onChange={(next) => setParams(next === "borrowing" ? {} : { view: next }, { replace: true })}
        options={[
          { value: "borrowing", label: "Borrowing", count: summary.data?.borrowingActionCount },
          { value: "lending", label: "Lending", count: summary.data?.lendingActionCount },
          { value: "updates", label: "Updates", count: summary.data?.unreadCount },
        ]}
      />
      {view === "updates" ? <Updates /> : <Loans role={view === "borrowing" ? "borrower" : "lender"} />}
    </div>
  );
}

function Loans({ role }: { role: "borrower" | "lender" }) {
  const loans = useQuery({
    queryKey: ["loans", role],
    queryFn: () => api.loans(role),
    refetchInterval: 5000,
  });

  if (loans.isPending) return <ListSkeleton />;
  if (loans.isError) return <ErrorState message={errorMessage(loans.error)} onRetry={() => void loans.refetch()} />;

  if (loans.data.length === 0) {
    return role === "borrower" ? (
      <EmptyState
        icon="arrow-down-left"
        title="Nothing borrowed yet"
        action={<ButtonLink to="/">Browse items</ButtonLink>}
      >
        Requests you send and items you borrow will appear here.
      </EmptyState>
    ) : (
      <EmptyState
        icon="arrow-up-right"
        title="No requests yet"
        action={
          <ButtonLink to="/my-items" variant="secondary">
            See my items
          </ButtonLink>
        }
      >
        When someone asks to borrow one of your items, you'll answer here.
      </EmptyState>
    );
  }

  // Grouped by what the person can do, not by raw status: first what needs
  // them, then what is under way, then history.
  const open = (l: Loan) => ["requested", "approved", "on_loan", "return_pending"].includes(l.status);
  const groups = [
    { title: "Your turn", loans: loans.data.filter((l) => l.needsMyAction) },
    { title: "In progress", loans: loans.data.filter((l) => open(l) && !l.needsMyAction) },
    { title: "Finished", loans: loans.data.filter((l) => !open(l)) },
  ].filter((g) => g.loans.length > 0);

  return (
    <>
      {groups.map((group) => (
        <section key={group.title} className="stack">
          <h3 className="section-title">{group.title}</h3>
          <ul className="list">
            {group.loans.map((loan) => (
              <li key={loan.id}>
                <LoanRow loan={loan} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function LoanRow({ loan }: { loan: Loan }) {
  const look = loanLook(loan);
  const who = loan.role === "borrower" ? `From ${loan.owner.firstName}` : `To ${loan.borrower.firstName}`;
  return (
    <Link to={`/loans/${loan.id}`} className="list-row">
      <Thumb photoId={loan.item.photoId} category={loan.item.category} />
      <div className="grow">
        <div className="row-title">{loan.item.title}</div>
        <div className="row-sub">
          {who} · {dayRange(loan.startDate, loan.endDate)}
        </div>
        <div className="row-pill">
          <Pill look={look} />
        </div>
      </div>
      <span className="chev">
        <Icon name="chevron-right" size={20} />
      </span>
    </Link>
  );
}

function Updates() {
  const client = useQueryClient();
  const notices = useQuery({ queryKey: ["notifications"], queryFn: api.notifications, refetchInterval: 5000 });
  const markRead = useMutation({
    mutationFn: api.markNotificationsRead,
    onSuccess: () => void client.invalidateQueries({ queryKey: ["summary"] }),
  });

  // Seeing the list is what marks it read. The rows keep their "new" marker
  // for this visit so the person can tell which ones just arrived.
  const hasUnread = notices.data?.some((n) => !n.read) ?? false;
  const { mutate } = markRead;
  useEffect(() => {
    if (hasUnread) mutate();
  }, [hasUnread, mutate]);

  if (notices.isPending) return <ListSkeleton />;
  if (notices.isError) return <ErrorState message={errorMessage(notices.error)} onRetry={() => void notices.refetch()} />;
  if (notices.data.length === 0) {
    return (
      <EmptyState icon="bell" title="No updates yet">
        Replies to your requests and news about your items will appear here.
      </EmptyState>
    );
  }
  return (
    <ul className="list">
      {notices.data.map((notice) => (
        <li key={notice.id}>
          <NoticeRow notice={notice} />
        </li>
      ))}
    </ul>
  );
}

function NoticeRow({ notice }: { notice: Notice }) {
  const content = (
    <>
      <div className="chain-dot" style={notice.read ? { background: "var(--surface-sunk)", color: "var(--ink-2)" } : undefined}>
        <Icon name="bell" size={20} />
      </div>
      <div className="grow">
        <div style={{ fontWeight: notice.read ? 500 : 650 }}>
          {notice.read ? null : <span className="sr-only">New: </span>}
          {notice.title}
        </div>
        {notice.body ? <div className="small muted">{notice.body}</div> : null}
        <div className="caption" style={{ marginTop: 2 }}>
          {friendlyTime(notice.createdAt)}
        </div>
      </div>
      {notice.loanId ? (
        <span className="chev">
          <Icon name="chevron-right" size={20} />
        </span>
      ) : null}
    </>
  );
  return notice.loanId ? (
    <Link to={`/loans/${notice.loanId}`} className="list-row">
      {content}
    </Link>
  ) : (
    <div className="list-row" style={{ cursor: "default" }}>
      {content}
    </div>
  );
}
