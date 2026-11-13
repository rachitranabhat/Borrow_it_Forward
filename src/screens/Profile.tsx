import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { AREAS, LIMITS } from "../../shared/constants.ts";
import type { Me } from "../../shared/types.ts";
import { api, ApiError, errorMessage } from "../api.ts";
import { Icon } from "../components/Icon.tsx";
import { Button, Field, Note, Sheet, useToast } from "../components/ui.tsx";
import { useScreen } from "../lib/hooks.ts";

export function Profile({ me }: { me: Me }) {
  useScreen("Profile");
  const client = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const items = useQuery({ queryKey: ["my-items"], queryFn: api.myItems });

  const signOut = useMutation({
    mutationFn: api.signOut,
    onSuccess: () => {
      // Nothing from this account may linger for the next person on this device.
      client.clear();
      client.setQueryData(["me"], null);
      try {
        sessionStorage.clear();
      } catch {
        // storage unavailable: nothing was kept
      }
      navigate("/welcome", { replace: true });
    },
    onError: (error) => toast.show(errorMessage(error), { error: true }),
  });

  const lent = items.data?.reduce((sum, item) => sum + item.timesLent, 0) ?? 0;

  return (
    <div className="page has-tabbar">
      <div className="page-head">
        <h1>Profile</h1>
      </div>

      <div className="card stack">
        <div className="row">
          <div className="chain-dot" style={{ width: 56, height: 56 }}>
            <Icon name="user" size={28} />
          </div>
          <div className="grow">
            <h2>{me.firstName}</h2>
            <div className="row-sub">{me.area}</div>
          </div>
          <Button variant="quiet" onClick={() => setEditing(true)}>
            Edit
          </Button>
        </div>
        <p className="caption">
          Other members see only your first name and general area. Your email ({me.email}) stays private.
        </p>
      </div>

      <div className="stat-row">
        <div className="stat">
          <strong>{me.listedCount}</strong>
          <span className="small muted">{me.listedCount === 1 ? "item listed" : "items listed"}</span>
        </div>
        <div className="stat">
          <strong>{lent}</strong>
          <span className="small muted">{lent === 1 ? "time your items were borrowed" : "times your items were borrowed"}</span>
        </div>
      </div>

      {me.canBorrow ? (
        <Note tone="good" icon="check-circle">
          You've listed an item, so you can borrow from anyone.
        </Note>
      ) : (
        <Note tone="wait" icon="info">
          List one item of your own to start borrowing. <Link to="/my-items/new">List an item</Link>
        </Note>
      )}

      <ul className="list">
        <li>
          <Link to="/how-it-works" className="list-row" style={{ minHeight: 56 }}>
            <Icon name="info" />
            <span className="grow row-title">How Borrow It Forward works</span>
            <span className="chev">
              <Icon name="chevron-right" size={20} />
            </span>
          </Link>
        </li>
        <li>
          <Link to="/scan" className="list-row" style={{ minHeight: 56 }}>
            <Icon name="qr" />
            <span className="grow row-title">Scan an item tag</span>
            <span className="chev">
              <Icon name="chevron-right" size={20} />
            </span>
          </Link>
        </li>
      </ul>

      <Button variant="secondary" icon="signout" block busy={signOut.isPending} onClick={() => signOut.mutate()}>
        Sign out
      </Button>

      <p className="caption" style={{ textAlign: "center" }}>
        Course prototype with sample data · COSC 2596, Group 09
      </p>

      <EditProfile me={me} open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}

function EditProfile({ me, open, onClose }: { me: Me; open: boolean; onClose: () => void }) {
  const client = useQueryClient();
  const toast = useToast();
  const [firstName, setFirstName] = useState(me.firstName);
  const [area, setArea] = useState(me.area);
  const [error, setError] = useState("");

  const save = useMutation({
    mutationFn: api.updateMe,
    onSuccess: (updated) => {
      client.setQueryData(["me"], updated);
      toast.show("Profile updated.");
      onClose();
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : errorMessage(caught)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!firstName.trim()) {
      setError("Enter your first name.");
      return;
    }
    setError("");
    save.mutate({ firstName, area });
  }

  return (
    <Sheet open={open} title="Edit profile" onClose={onClose}>
      <form className="stack-l" onSubmit={submit} noValidate>
        <Field label="First name" error={error}>
          {(props) => (
            <input
              {...props}
              className="input"
              autoComplete="given-name"
              maxLength={LIMITS.firstName}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          )}
        </Field>
        <Field label="General area">
          {(props) => (
            <select {...props} className="select" value={area} onChange={(e) => setArea(e.target.value)}>
              {AREAS.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          )}
        </Field>
        <Button type="submit" block busy={save.isPending}>
          Save
        </Button>
      </form>
    </Sheet>
  );
}
