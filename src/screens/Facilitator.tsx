import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import type { FacilitatorState } from "../../shared/types.ts";
import { api, ApiError, errorMessage } from "../api.ts";
import { Button, Chips, ConfirmSheet, Field, Note, useToast } from "../components/ui.tsx";
import { friendlyTime } from "../lib/format.ts";
import { useScreen } from "../lib/hooks.ts";

/**
 * Study set-up for the test team, kept apart from the member app (reached only
 * by typing /facilitator, and protected by a PIN). Usability sessions need a
 * known starting state and a reset between participants; P1's comparison needs
 * half the participants to see the chain view and half not.
 */
export function Facilitator() {
  useScreen("Facilitator");
  const client = useQueryClient();
  const toast = useToast();
  // Held in memory only: closing or reloading the page locks it again.
  const [pin, setPin] = useState("");
  const [typed, setTyped] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const state = useQuery({
    queryKey: ["facilitator", pin],
    queryFn: () => api.facilitator.state(pin),
    enabled: pin !== "",
    retry: false,
    refetchInterval: 5000,
  });
  const apply = (next: FacilitatorState) => client.setQueryData(["facilitator", pin], next);
  const onError = (error: unknown) => toast.show(errorMessage(error), { error: true });

  const settings = useMutation({
    mutationFn: (input: Parameters<typeof api.facilitator.settings>[1]) => api.facilitator.settings(pin, input),
    onSuccess: (next) => {
      apply(next);
      toast.show("Saved.");
    },
    onError,
  });
  const setChain = useMutation({
    mutationFn: (input: { id: number; showChain: boolean }) => api.facilitator.setChain(pin, input.id, input.showChain),
    onSuccess: apply,
    onError,
  });
  const reset = useMutation({
    mutationFn: () => api.facilitator.reset(pin),
    onSuccess: (next) => {
      apply(next);
      setConfirmReset(false);
      // Every account is gone, including one signed in on this device.
      client.setQueryData(["me"], null);
      toast.show("Sample data restored. Ready for the next participant.");
    },
    onError: (error) => {
      setConfirmReset(false);
      onError(error);
    },
  });

  const wrongPin = state.error instanceof ApiError && state.error.status === 401;

  if (pin === "" || wrongPin) {
    return (
      <main className="page">
        <div className="stack">
          <h1>Facilitator</h1>
          <p className="muted">For the test team. Enter the PIN shown in the server console.</p>
        </div>
        <form
          className="stack-l"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            setPin(typed.trim());
          }}
        >
          <Field label="PIN" error={wrongPin ? "That PIN isn't right." : undefined}>
            {(props) => (
              <input
                {...props}
                className="input"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" block>
            Unlock
          </Button>
          <Link to="/" className="btn btn-quiet">
            Back to the app
          </Link>
        </form>
      </main>
    );
  }

  if (state.isPending) return <main className="page"><p role="status">Loading…</p></main>;
  if (state.isError) {
    return (
      <main className="page">
        <Note tone="alert" icon="alert">
          {errorMessage(state.error)}
        </Note>
      </main>
    );
  }

  const data = state.data;
  return (
    <main className="page">
      <div className="stack">
        <h1>Facilitator</h1>
        <p className="muted">
          {data.counts.accounts} accounts · {data.counts.sampleMembers} sample members · {data.counts.items} items ·{" "}
          {data.counts.loans} loans
        </p>
      </div>

      <section className="card stack">
        <h2>Between participants</h2>
        <p className="small muted">
          Removes every account, listing and request made during testing and restores the sample community. Anyone
          signed in is signed out.
        </p>
        <Button variant="danger" onClick={() => setConfirmReset(true)}>
          Reset to sample data
        </Button>
      </section>

      <section className="card stack">
        <h2>Study condition</h2>
        <Chips
          legend="New accounts see the Forward (chain) view"
          name="chain"
          value={data.newAccountChain}
          onChange={(newAccountChain) => settings.mutate({ newAccountChain })}
          options={[
            { value: "on", label: "Always" },
            { value: "off", label: "Never" },
            { value: "alternate", label: "Alternate" },
          ]}
        />
        <p className="small muted">
          “Alternate” gives every second new account the chain view, for the with/without comparison planned in P1.
        </p>
      </section>

      <section className="card stack">
        <h2>Sample community</h2>
        <label className="switch-row">
          <input
            type="checkbox"
            checked={data.simulator}
            onChange={(e) => settings.mutate({ simulator: e.target.checked })}
          />
          Sample members reply automatically
        </label>
        <p className="small muted">
          When on, sample owners answer requests and a sample member asks to borrow a participant's first listing, so
          one person can complete every task alone. Turn it off when two people test together.
        </p>
      </section>

      <section className="stack">
        <h3 className="section-title">Accounts</h3>
        {data.accounts.length === 0 ? (
          <p className="muted small">No accounts yet.</p>
        ) : (
          <ul className="list">
            {data.accounts.map((account) => (
              <li key={account.id} className="list-row" style={{ cursor: "default", minHeight: 60 }}>
                <div className="grow">
                  <div className="row-title">{account.firstName}</div>
                  <div className="row-sub">Joined {friendlyTime(account.createdAt)}</div>
                </div>
                <label className="switch-row">
                  <input
                    type="checkbox"
                    checked={account.showChain}
                    onChange={(e) => setChain.mutate({ id: account.id, showChain: e.target.checked })}
                  />
                  Chain view
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link to="/" className="btn btn-secondary">
        Open the app
      </Link>

      <ConfirmSheet
        open={confirmReset}
        title="Reset to sample data?"
        body="Everything created during testing will be permanently removed. Notes or timings you need should already be on your data sheet."
        confirmLabel="Reset now"
        cancelLabel="Don't reset"
        danger
        busy={reset.isPending}
        onConfirm={() => reset.mutate()}
        onClose={() => setConfirmReset(false)}
      />
    </main>
  );
}
