import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { api, errorMessage } from "../api.ts";
import { Button, ErrorState, Loading, Note, TopBar } from "../components/ui.tsx";
import { useScreen } from "../lib/hooks.ts";

export const formatCode = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;

/**
 * The owner's printable tag for an item. The QR code holds only a link with
 * the item's opaque code: no names, no contact details. Scanning it opens the
 * item's page for a signed-in member and does nothing else.
 */
export function ItemTag() {
  useScreen("Item tag");
  const id = Number(useParams().id);
  const item = useQuery({ queryKey: ["item", id], queryFn: () => api.item(id) });
  const code = item.data?.code ?? null;
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    void QRCode.toDataURL(`${window.location.origin}/t/${code}`, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 440,
    }).then((url) => {
      if (!cancelled) setQr(url);
    });
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (item.isPending) {
    return (
      <div className="page">
        <TopBar title="" fallback="/my-items" />
        <Loading />
      </div>
    );
  }
  if (item.isError || !code) {
    return (
      <div className="page">
        <TopBar title="" fallback="/my-items" />
        <ErrorState message={item.isError ? errorMessage(item.error) : "Only the owner can see this item's tag."} />
      </div>
    );
  }

  return (
    <div className="page">
      <TopBar title="Item tag" fallback={`/items/${id}`} />
      <div className="stack no-print">
        <h1>Item tag</h1>
        <p className="muted">
          Print this and attach it to your {item.data.title}. Anyone signed in can scan it to open the item's page.
        </p>
      </div>
      <div className="card tag">
        <strong>{item.data.title}</strong>
        {qr ? <img src={qr} alt={`QR code for ${item.data.title}`} /> : <Loading label="Drawing code" />}
        <div>
          <div className="caption">Or enter this code in the app</div>
          <div className="tag-code">{formatCode(code)}</div>
        </div>
        <div className="caption">Borrow It Forward</div>
      </div>
      <Button variant="secondary" icon="printer" block onClick={() => window.print()}>
        Print tag
      </Button>
      <div className="no-print">
        <Note tone="muted">
          The tag only identifies the item. It doesn't lend it: people still send a request and you still approve.
        </Note>
      </div>
    </div>
  );
}
