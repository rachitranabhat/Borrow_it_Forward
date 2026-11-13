import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef } from "react";
import { Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router";
import { api } from "./api.ts";
import { Icon, type IconName } from "./components/Icon.tsx";
import { ErrorState, Loading, useToast } from "./components/ui.tsx";
import { useMe, useRefreshAll } from "./lib/hooks.ts";
import { Activity } from "./screens/Activity.tsx";
import { Browse } from "./screens/Browse.tsx";
import { Facilitator } from "./screens/Facilitator.tsx";
import { Forward } from "./screens/Forward.tsx";
import { HowItWorks } from "./screens/HowItWorks.tsx";
import { ItemDetail } from "./screens/ItemDetail.tsx";
import { ItemForm } from "./screens/ItemForm.tsx";
import { LoanDetail } from "./screens/LoanDetail.tsx";
import { MyItems } from "./screens/MyItems.tsx";
import { Profile } from "./screens/Profile.tsx";
import { SignIn, SignUp, Welcome } from "./screens/Welcome.tsx";

// The QR reader and generator are large and rarely needed, so they are only
// downloaded when someone opens those screens. First load stays quick.
const ItemTag = lazy(() => import("./screens/ItemTag.tsx").then((m) => ({ default: m.ItemTag })));
const Scan = lazy(() => import("./screens/Scan.tsx").then((m) => ({ default: m.Scan })));
const TagLanding = lazy(() => import("./screens/Scan.tsx").then((m) => ({ default: m.TagLanding })));

const pageLoading = (
  <div className="page">
    <Loading />
  </div>
);

export function App() {
  const me = useMe();
  const location = useLocation();

  // A new screen starts at the top, and keyboard / screen-reader focus moves
  // to it, as it would on a full page load.
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  if (location.pathname === "/facilitator") return <Facilitator />;

  if (me.isPending) {
    return (
      <main className="page">
        <Loading label="Opening Borrow It Forward" />
      </main>
    );
  }
  if (me.isError) {
    return (
      <main className="page">
        <ErrorState message="Can't reach Borrow It Forward. Check your connection." onRetry={() => void me.refetch()} />
      </main>
    );
  }

  const user = me.data;
  // Where a signed-out visitor was heading (for example a scanned item tag).
  const next = `${location.pathname}${location.search}`;

  return (
    <main ref={mainRef} tabIndex={-1} style={{ outline: "none" }}>
      {user ? <LiveUpdates /> : null}
      <Suspense fallback={pageLoading}>
      <Routes>
        {user ? (
          <>
            <Route element={<Tabs showChain={user.showChain} />}>
              <Route path="/" element={<Browse />} />
              <Route path="/activity" element={<Activity />} />
              <Route path="/my-items" element={<MyItems />} />
              <Route path="/forward" element={user.showChain ? <Forward /> : <Navigate to="/" replace />} />
              <Route path="/profile" element={<Profile me={user} />} />
            </Route>
            <Route path="/items/:id" element={<ItemDetail me={user} />} />
            <Route path="/items/:id/edit" element={<ItemForm />} />
            <Route path="/items/:id/tag" element={<ItemTag />} />
            <Route path="/my-items/new" element={<ItemForm />} />
            <Route path="/loans/:id" element={<LoanDetail />} />
            <Route path="/scan" element={<Scan />} />
            <Route path="/t/:code" element={<TagLanding />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        ) : (
          <>
            <Route path="/welcome" element={<Welcome />} />
            <Route path="/sign-in" element={<SignIn />} />
            <Route path="/sign-up" element={<SignUp />} />
            <Route
              path="*"
              element={<Navigate to={next === "/" ? "/welcome" : `/welcome?next=${encodeURIComponent(next)}`} replace />}
            />
          </>
        )}
      </Routes>
      </Suspense>
    </main>
  );
}

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Browse", icon: "browse" },
  { to: "/activity", label: "Activity", icon: "activity" },
  { to: "/my-items", label: "My items", icon: "box" },
  { to: "/forward", label: "Forward", icon: "forward" },
  { to: "/profile", label: "Profile", icon: "user" },
];

/** The five top-level places. Always visible there, always in the same order. */
function Tabs({ showChain }: { showChain: boolean }) {
  const summary = useSummary();
  const actionCount = summary.data?.actionCount ?? 0;

  return (
    <div className="shell">
      <Outlet />
      <nav className="tabbar no-print" aria-label="Main">
        <div className="tabbar-brand">
          <div className="brand-mark brand-mark-sm" aria-hidden="true">
            <Icon name="forward" size={20} />
          </div>
          <div>
            <div className="tabbar-brand-title">Borrow It Forward</div>
            <div className="caption">Algoma Brampton</div>
          </div>
        </div>
        <ul>
          {TABS.filter((tab) => showChain || tab.to !== "/forward").map((tab) => (
            <li key={tab.to}>
              <NavLink to={tab.to} end={tab.to === "/"} className="tab">
                <Icon name={tab.icon} />
                <span>{tab.label}</span>
                {tab.to === "/activity" && actionCount > 0 ? (
                  <span className="tab-badge">
                    {actionCount}
                    <span className="sr-only"> waiting for you</span>
                  </span>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="tabbar-foot">
          <NavLink to="/how-it-works" className="tabbar-foot-link">
            <Icon name="info" size={18} />
            <span>How it works</span>
          </NavLink>
          <p className="caption">Sample prototype · No real items exchanged</p>
        </div>
      </nav>
    </div>
  );
}

/** Polled every few seconds; shared by the tab badge and the update messages. */
function useSummary() {
  return useQuery({ queryKey: ["summary"], queryFn: api.summary, refetchInterval: 4000 });
}

/** Runs on every signed-in screen, so updates are announced wherever the person is. */
function LiveUpdates() {
  const summary = useSummary();
  useNoticeToasts(summary.data?.latestNoticeId);
  return null;
}

/**
 * When something happens while the person is looking elsewhere (a request is
 * approved, an item comes back), say so with a brief message that links to it.
 * Without motion, a change on screen easily goes unnoticed.
 */
function useNoticeToasts(latestId: number | undefined): void {
  const toast = useToast();
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;
  const refreshAll = useRefreshAll();
  const seen = useRef<number | null>(null);

  useEffect(() => {
    if (latestId === undefined) return;
    if (seen.current === null) {
      seen.current = latestId; // first load: nothing is "new"
      return;
    }
    if (latestId <= seen.current) return;
    const since = seen.current;
    seen.current = latestId;
    refreshAll();
    void api.notifications().then((notices) => {
      const fresh = notices.filter((n) => n.id > since);
      const newest = fresh[0];
      if (!newest) return;
      // Already looking at that very request: the screen itself shows the change.
      if (newest.loanId && pathRef.current === `/loans/${newest.loanId}`) return;
      toast.show(newest.title, {
        action: newest.loanId ? { label: "View", to: `/loans/${newest.loanId}` } : undefined,
      });
    });
  }, [latestId, toast, refreshAll]);
}
