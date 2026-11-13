import { useSearchParams } from "react-router";
import { MAX_OPEN_BORROWS } from "../../shared/constants.ts";
import { ButtonLink, Note, TopBar } from "../components/ui.tsx";
import { useScreen } from "../lib/hooks.ts";

/**
 * The model in three steps. Shown once after sign-up and always available from
 * Profile. It states the one rule that is unlike ordinary borrowing: you list
 * first, and you never owe the person who lent to you.
 */
export function HowItWorks() {
  useScreen("How it works");
  const [params] = useSearchParams();
  const firstVisit = params.get("welcome") === "1";
  const rawNext = params.get("next");
  const next = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : null;

  return (
    <div className="page has-footer">
      {firstVisit ? null : <TopBar title="" fallback="/profile" />}
      <div className="stack">
        <h1>{firstVisit ? "Welcome. Here's how it works" : "How it works"}</h1>
      </div>
      <ol className="how-steps">
        <li>
          <span className="how-num">1</span>
          <div>
            <strong>List one item first</strong>
            <p className="muted small">
              Before you borrow, add one thing of your own that others could use. That's your contribution to the
              shared pool.
            </p>
          </div>
        </li>
        <li>
          <span className="how-num">2</span>
          <div>
            <strong>Ask to borrow</strong>
            <p className="muted small">
              Choose your days and send a request. The owner approves or declines. You can have up to{" "}
              {MAX_OPEN_BORROWS} borrows open at a time.
            </p>
          </div>
        </li>
        <li>
          <span className="how-num">3</span>
          <div>
            <strong>Pick up, use, return</strong>
            <p className="muted small">
              Meet at a public spot on campus. Both of you note the item's condition at pick-up and return. The item
              always goes back to its owner.
            </p>
          </div>
        </li>
        <li>
          <span className="how-num">4</span>
          <div>
            <strong>Pay it forward</strong>
            <p className="muted small">
              You don't owe the person who lent to you. You keep things moving by lending your item to whoever asks
              next.
            </p>
          </div>
        </li>
      </ol>
      <Note>
        This is a course prototype with sample members and items. Sample members reply within a few seconds, and no
        real items change hands.
      </Note>
      {firstVisit ? (
        <div className="footer-bar">
          <div className="footer-bar-inner">
            <ButtonLink to={next ?? "/"} block>
              {next ? "Continue" : "Start browsing"}
            </ButtonLink>
          </div>
        </div>
      ) : null}
    </div>
  );
}
