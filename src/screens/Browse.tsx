import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CATEGORIES, type CategoryId } from "../../shared/constants.ts";
import type { ItemSummary } from "../../shared/types.ts";
import { api, errorMessage } from "../api.ts";
import { Icon } from "../components/Icon.tsx";
import { Button, Chips, EmptyState, ErrorState, ListSkeleton, Pill, Thumb } from "../components/ui.tsx";
import { availabilityLook } from "../lib/format.ts";
import { useMe, useScreen } from "../lib/hooks.ts";

const CATEGORY_OPTIONS = [
  { value: "all" as const, label: "All" },
  ...CATEGORIES.map((c) => ({ value: c.id, label: c.label, icon: c.id })),
];

export function Browse() {
  useScreen("Browse");
  const me = useMe();
  // The controls answer instantly from local state; the address bar follows.
  // Keeping the search in the address means Back restores exactly what was on
  // screen, and a reload shows the same results.
  const [params, setParams] = useSearchParams();
  const [typed, setTyped] = useState(params.get("q") ?? "");
  const [q, setQ] = useState(typed.trim());
  const [category, setCategory] = useState<CategoryId | null>((params.get("category") as CategoryId | null) ?? null);
  const [availableOnly, setAvailableOnly] = useState(params.get("available") === "1");

  useEffect(() => {
    // Wait for a pause in typing before searching.
    const timer = window.setTimeout(() => setQ(typed.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [typed]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (category) next.set("category", category);
    if (availableOnly) next.set("available", "1");
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, category, availableOnly]);

  function clearAll() {
    setTyped("");
    setQ("");
    setCategory(null);
    setAvailableOnly(false);
  }

  const items = useQuery({
    queryKey: ["items", q, category, availableOnly],
    queryFn: () => api.items({ q, category, availableOnly }),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });

  const filtered = Boolean(q || category || availableOnly);

  return (
    <div className="page has-tabbar">
      <div className="stack">
        <div className="page-head">
          <h1>Browse</h1>
          <Link to="/scan" className="icon-btn">
            <Icon name="qr" size={22} />
            Scan tag
          </Link>
        </div>
        <p className="caption">Algoma Brampton · Return the item, forward the favour</p>
      </div>

      {me.data && !me.data.canBorrow ? (
        // Testing: most observed participants skipped this and only met the rule on an item page, so it states the rule plainly.
        <div className="home-banner" role="note">
          <Icon name="info" size={22} />
          <div className="grow">
            <strong>To borrow, first list one item of your own</strong>
            <p className="small muted">It takes about a minute. Anything you rarely use counts.</p>
          </div>
          <Link to="/my-items/new" className="btn btn-secondary home-banner-btn">
            List an item
          </Link>
        </div>
      ) : null}

      <div className="stack">
        <div className="search" role="search">
          <Icon name="search" size={20} />
          <label className="sr-only" htmlFor="search">
            Search items
          </label>
          <input
            id="search"
            className="input"
            type="search"
            enterKeyHint="search"
            placeholder="Search items, e.g. drill"
            maxLength={60}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
        <Chips
          legend="Category"
          hideLegend
          scroll
          name="category"
          options={CATEGORY_OPTIONS}
          value={category ?? "all"}
          onChange={(value) => setCategory(value === "all" ? null : value)}
        />
        <label className="switch-row">
          <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} />
          Only show items available now
        </label>
      </div>

      {items.isPending ? (
        <ListSkeleton />
      ) : items.isError ? (
        <ErrorState message={errorMessage(items.error)} onRetry={() => void items.refetch()} />
      ) : items.data.length === 0 ? (
        filtered ? (
          <EmptyState
            icon="search"
            title="Nothing matches"
            action={
              <Button variant="secondary" onClick={clearAll}>
                Clear search and filters
              </Button>
            }
          >
            {q ? `No items match "${q}"` : "No items match these filters"}
            {category ? ` in ${CATEGORIES.find((c) => c.id === category)?.label}` : ""}
            {availableOnly ? " that are available now" : ""}. Try another word or fewer filters.
          </EmptyState>
        ) : (
          <EmptyState icon="box" title="No items yet">
            Be the first to list something.
          </EmptyState>
        )
      ) : (
        <section aria-label="Items" className="stack">
          <p className="caption" role="status" aria-live="polite">
            {items.data.length === 1 ? "1 item" : `${items.data.length} items`}
            {filtered ? " found" : ""}
          </p>
          <ul className="list">
            {items.data.map((item) => (
              <li key={item.id}>
                <ItemRow item={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function ItemRow({ item }: { item: ItemSummary }) {
  return (
    <Link to={`/items/${item.id}`} className="list-row">
      <Thumb photoId={item.photoId} category={item.category} />
      <div className="grow">
        <div className="row-title">{item.title}</div>
        <div className="row-sub">
          {item.isMine ? "Your item" : `${item.owner.firstName} · ${item.owner.area}`}
        </div>
        <div className="row-pill">
          <Pill look={availabilityLook(item.availability)} />
        </div>
      </div>
      <span className="chev">
        <Icon name="chevron-right" size={20} />
      </span>
    </Link>
  );
}
