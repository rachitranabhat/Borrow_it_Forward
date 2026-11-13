import { useMutation } from "@tanstack/react-query";
import jsQR from "jsqr";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";
import { api, errorMessage } from "../api.ts";
import { Button, Field, Loading, TopBar } from "../components/ui.tsx";
import { useScreen } from "../lib/hooks.ts";

type CameraState = "starting" | "live" | "unavailable" | "denied";

/**
 * Find an item from its tag: point the camera at the QR code, or type the
 * code printed under it. Typing always works, so nobody is stuck without a
 * camera, without permission, or on a connection where the camera is blocked.
 */
export function Scan() {
  useScreen("Scan a tag");
  const navigate = useNavigate();
  const location = useLocation();
  const [typed, setTyped] = useState("");
  // A scanned link that matched nothing lands here with the reason.
  const [error, setError] = useState<string>((location.state as { error?: string } | null)?.error ?? "");
  const lastTried = useRef("");

  const lookup = useMutation({
    mutationFn: (code: string) => api.itemByCode(code),
    onSuccess: ({ id }) => navigate(`/items/${id}`, { replace: true }),
    onError: (caught) => setError(errorMessage(caught)),
  });
  const { mutate, isPending } = lookup;

  function onScan(text: string) {
    // The camera sees the same code many times a second: look each one up once.
    if (isPending || text === lastTried.current) return;
    lastTried.current = text;
    setError("");
    mutate(text);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const code = typed.replace(/[^a-z0-9]/gi, "");
    if (code.length !== 8) {
      setError("The code has 8 letters and numbers, like K7QM-3XTP.");
      return;
    }
    setError("");
    mutate(code);
  }

  return (
    <div className="page">
      <TopBar title="" fallback="/" />
      <div className="stack">
        <h1>Scan a tag</h1>
        <p className="muted">Point your camera at the QR code on an item's tag.</p>
      </div>

      <Camera onScan={onScan} />

      <form className="stack-l" onSubmit={submit} noValidate>
        <Field label="Or type the code under the QR" hint="8 letters and numbers, like K7QM-3XTP." error={error}>
          {(props) => (
            <input
              {...props}
              className="input"
              autoCapitalize="characters"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              maxLength={12}
              value={typed}
              onChange={(e) => setTyped(e.target.value.toUpperCase())}
            />
          )}
        </Field>
        <Button type="submit" variant="secondary" block busy={isPending}>
          {isPending ? "Looking it up" : "Find item"}
        </Button>
      </form>
    </div>
  );
}

function Camera({ onScan }: { onScan: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>("starting");
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    function tick() {
      const video = videoRef.current;
      if (stopped || !video || !context) return;
      if (video.readyState >= 2 && video.videoWidth > 0) {
        // A downscaled frame is plenty for a QR code and keeps the phone cool.
        const scale = Math.min(1, 480 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(image.data, image.width, image.height, { inversionAttempts: "dontInvert" });
        if (found?.data) onScanRef.current(found.data);
      }
      frame = window.setTimeout(tick, 160);
    }

    async function start() {
      // Browsers only allow the camera on https or localhost.
      if (!navigator.mediaDevices?.getUserMedia) {
        setState("unavailable");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setState("live");
        tick();
      } catch (caught) {
        const name = (caught as { name?: string }).name;
        setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
      }
    }

    void start();
    return () => {
      stopped = true;
      window.clearTimeout(frame);
      stream?.getTracks().forEach((t) => t.stop()); // release the camera when leaving
    };
  }, []);

  return (
    <div className="scanner">
      <video ref={videoRef} muted playsInline aria-label="Camera preview" hidden={state !== "live"} />
      {state === "live" ? <div className="scanner-frame" aria-hidden="true" /> : null}
      {state === "starting" ? <p>Starting camera…</p> : null}
      {state === "denied" ? (
        <p>Camera access is off for this site. You can turn it on in your browser settings, or type the code below.</p>
      ) : null}
      {state === "unavailable" ? (
        <p>The camera isn't available in this browser right now. Type the code below instead.</p>
      ) : null}
    </div>
  );
}

/** Where a scanned tag's link lands: straight on the item, or back to Scan with the reason. */
export function TagLanding() {
  const { code = "" } = useParams();
  const [failed, setFailed] = useState(false);
  const [itemId, setItemId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .itemByCode(code)
      .then(({ id }) => !cancelled && setItemId(id))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (itemId !== null) return <Navigate to={`/items/${itemId}`} replace />;
  if (failed) {
    return <Navigate to="/scan" replace state={{ error: "That tag doesn't match any item. Check the code and try again." }} />;
  }
  return (
    <div className="page">
      <Loading label="Finding item" />
    </div>
  );
}
