import { useQuery } from "@tanstack/react-query";
import type { ChainLink } from "../../shared/types.ts";
import { api, errorMessage } from "../api.ts";
import { Icon } from "../components/Icon.tsx";
import { ButtonLink, EmptyState, ErrorState, ListSkeleton, Note } from "../components/ui.tsx";
import { friendlyTime, possessive } from "../lib/format.ts";
import { useScreen } from "../lib/hooks.ts";

/**
 * The pay-it-forward chain (P1): makes an otherwise invisible contribution
 * visible. "Your luggage scale helped Maya → Maya's tent helped James."
 */
export function Forward() {
  useScreen("Forward");
  const chain = useQuery({ queryKey: ["chain"], queryFn: api.chain, refetchInterval: 8000 });

  return (
    <div className="page has-tabbar">
      <div className="page-head">
        <h1>Forward</h1>
      </div>

      {chain.isPending ? (
        <ListSkeleton rows={3} />
      ) : chain.isError ? (
        <ErrorState message={errorMessage(chain.error)} onRetry={() => void chain.refetch()} />
      ) : (
        <>
          <div className="stat-row">
            <div className="stat">
              <strong>{chain.data.peopleHelped}</strong>
              <span className="small muted">
                {chain.data.peopleHelped === 1 ? "person helped by your items" : "people helped by your items"}
              </span>
            </div>
            <div className="stat">
              <strong>{chain.data.onwardCount}</strong>
              <span className="small muted">
                {chain.data.onwardCount === 1 ? "time they then helped someone else" : "times they then helped someone else"}
              </span>
            </div>
          </div>

          <section className="stack" aria-label="Where your sharing went">
            <h3 className="section-title">Where your sharing went</h3>
            {chain.data.given.length === 0 ? (
              <div className="card">
                <EmptyState
                  icon="forward"
                  title="Your chain starts here"
                  action={
                    <ButtonLink to="/my-items" variant="secondary">
                      See my items
                    </ButtonLink>
                  }
                >
                  When someone borrows one of your items, you'll see who it helped and how they passed the favour on.
                </EmptyState>
              </div>
            ) : (
              chain.data.given.map((link) => (
                <div className="card" key={link.loanId}>
                  <ul className="chain">
                    <Link link={link} first />
                  </ul>
                </div>
              ))
            )}
          </section>

          {chain.data.received.length > 0 ? (
            <section className="stack" aria-label="Passed to you">
              <h3 className="section-title">Passed to you</h3>
              <div className="card">
                <ul className="chain">
                  {chain.data.received.map((link) => (
                    <li key={link.loanId} className="chain-link">
                      <span className="chain-dot">
                        <Icon name={link.category} size={20} />
                      </span>
                      <div className="grow">
                        <div>
                          <strong>{possessive(link.ownerFirstName)}</strong> {link.itemTitle} helped <strong>you</strong>
                        </div>
                        <div className="caption">{friendlyTime(link.when)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ) : null}

          <Note tone="good" icon="forward">
            You don't repay the person who lent to you. You keep the chain going by lending your own items to whoever
            needs them next.
          </Note>
        </>
      )}
    </div>
  );
}

function Link({ link, first }: { link: ChainLink; first?: boolean }) {
  return (
    <li>
      <div className="chain-link">
        <span className="chain-dot">
          <Icon name={link.category} size={20} />
        </span>
        <div className="grow">
          <div>
            <strong>{first ? "Your" : possessive(link.ownerFirstName)}</strong> {link.itemTitle} helped{" "}
            <strong>{link.borrowerFirstName}</strong>
          </div>
          <div className="caption">{friendlyTime(link.when)}</div>
        </div>
      </div>
      {link.onward.length > 0 ? (
        <>
          <div className="chain-arrow">
            <Icon name="arrow-down" size={16} />
            then {link.borrowerFirstName} passed it on
          </div>
          <ul className="chain">
            {link.onward.map((next) => (
              <Link key={next.loanId} link={next} />
            ))}
          </ul>
        </>
      ) : null}
    </li>
  );
}
