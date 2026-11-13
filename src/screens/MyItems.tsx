import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api, errorMessage } from "../api.ts";
import { Icon } from "../components/Icon.tsx";
import { ButtonLink, EmptyState, ErrorState, ListSkeleton, Note, Pill, Thumb } from "../components/ui.tsx";
import { availabilityLook, times } from "../lib/format.ts";
import { useMe, useScreen } from "../lib/hooks.ts";

export function MyItems() {
  useScreen("My items");
  const me = useMe();
  const items = useQuery({ queryKey: ["my-items"], queryFn: api.myItems, refetchInterval: 8000 });

  return (
    <div className="page has-tabbar">
      <div className="page-head">
        <h1>My items</h1>
      </div>

      {items.isPending ? (
        <ListSkeleton rows={2} />
      ) : items.isError ? (
        <ErrorState message={errorMessage(items.error)} onRetry={() => void items.refetch()} />
      ) : items.data.length === 0 ? (
        <EmptyState
          icon="box"
          title="List your first item"
          action={
            <ButtonLink to="/my-items/new" icon="plus">
              List an item
            </ButtonLink>
          }
        >
          Share something you rarely use. Once you've listed one item, you can borrow from anyone.
        </EmptyState>
      ) : (
        <>
          {me.data && !me.data.canBorrow ? (
            <Note tone="wait" icon="info">
              Your items are paused, so you can't send new borrow requests. Make one available again to borrow.
            </Note>
          ) : null}
          <ul className="list">
            {items.data.map((item) => (
              <li key={item.id}>
                <Link to={`/items/${item.id}`} className="list-row">
                  <Thumb photoId={item.photoId} category={item.category} />
                  <div className="grow">
                    <div className="row-title">{item.title}</div>
                    <div className="row-sub">
                      {item.timesLent > 0 ? `Borrowed ${times(item.timesLent)}` : "Not borrowed yet"} ·{" "}
                      {item.pickupSpot}
                    </div>
                    <div className="row-pill">
                      <Pill look={availabilityLook(item.availability)} />
                    </div>
                    {item.pendingRequestCount > 0 ? (
                      <div className="your-turn">
                        {item.pendingRequestCount === 1
                          ? "1 request waiting for you"
                          : `${item.pendingRequestCount} requests waiting for you`}
                      </div>
                    ) : null}
                  </div>
                  <span className="chev">
                    <Icon name="chevron-right" size={20} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <ButtonLink to="/my-items/new" icon="plus" block>
            List another item
          </ButtonLink>
        </>
      )}
    </div>
  );
}
