import type { CategoryId, ConditionId } from "../shared/constants.ts";
import type {
  ApiErrorBody,
  ChainView,
  FacilitatorState,
  ItemDetail,
  ItemStatus,
  ItemSummary,
  Loan,
  Me,
  Meta,
  MyItem,
  Notice,
  Summary,
} from "../shared/types.ts";

/** A failure the person can be told about in the server's own words. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
  get field(): string | undefined {
    return typeof this.details.field === "string" ? this.details.field : undefined;
  }
}

const OFFLINE_MESSAGE = "Can't reach Borrow It Forward. Check your connection and try again.";

async function request<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  let response: Response;
  try {
    const isBlob = body instanceof Blob;
    response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: {
        ...(method === "GET" ? {} : { "X-Requested-With": "borrow-it-forward" }),
        ...(body !== undefined && !isBlob ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isBlob ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "offline", OFFLINE_MESSAGE);
  }
  if (response.status === 204) return undefined as T;
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // An empty or non-JSON reply (for example the dev proxy while the API restarts).
  }
  if (!response.ok) {
    const error = (data as ApiErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "server_error",
      error?.message ?? (response.status >= 500 ? OFFLINE_MESSAGE : "Something went wrong. Please try again."),
      error?.details ?? {},
    );
  }
  return data as T;
}

export interface ItemInput {
  title: string;
  description: string;
  category: CategoryId;
  pickupSpot: string;
  maxDays: number;
  photoId: string | null;
}

export interface CheckInput {
  condition: ConditionId;
  note: string;
  photoId: string | null;
}

export type LoanAction = "approve" | "decline" | "cancel" | "pickup" | "return" | "confirm-return";

const pin = (value: string) => ({ "X-Facilitator-Pin": value });

export const api = {
  meta: () => request<Meta>("GET", "/meta"),
  me: () => request<Me>("GET", "/me"),
  signUp: (input: { firstName: string; email: string; password: string; area: string }) =>
    request<Me>("POST", "/auth/signup", input),
  signIn: (input: { email: string; password: string }) => request<Me>("POST", "/auth/signin", input),
  signOut: () => request<void>("POST", "/auth/signout", {}),
  updateMe: (input: { firstName: string; area: string }) => request<Me>("PATCH", "/me", input),
  summary: () => request<Summary>("GET", "/me/summary"),
  notifications: () => request<Notice[]>("GET", "/notifications"),
  markNotificationsRead: () => request<void>("POST", "/notifications/read", {}),
  chain: () => request<ChainView>("GET", "/chain"),

  items: (filter: { q: string; category: CategoryId | null; availableOnly: boolean }) => {
    const params = new URLSearchParams();
    if (filter.q.trim()) params.set("q", filter.q.trim());
    if (filter.category) params.set("category", filter.category);
    if (filter.availableOnly) params.set("available", "1");
    const query = params.toString();
    return request<ItemSummary[]>("GET", `/items${query ? `?${query}` : ""}`);
  },
  myItems: () => request<MyItem[]>("GET", "/items/mine"),
  item: (id: number) => request<ItemDetail>("GET", `/items/${id}`),
  itemByCode: (code: string) => request<{ id: number }>("GET", `/items/by-code/${encodeURIComponent(code)}`),
  createItem: (input: ItemInput) => request<ItemDetail>("POST", "/items", input),
  updateItem: (id: number, input: ItemInput) => request<ItemDetail>("PUT", `/items/${id}`, input),
  setItemStatus: (id: number, status: ItemStatus) =>
    request<{ status: ItemStatus }>("POST", `/items/${id}/status`, { status }),

  loans: (role: "borrower" | "lender") => request<Loan[]>("GET", `/loans?role=${role}`),
  loan: (id: number) => request<Loan>("GET", `/loans/${id}`),
  requestLoan: (input: { itemId: number; startDate: string; endDate: string; message: string }) =>
    request<Loan>("POST", "/loans", input),
  loanAction: (id: number, action: LoanAction, body: unknown = {}) =>
    request<Loan>("POST", `/loans/${id}/${action}`, body),

  uploadPhoto: (jpeg: Blob) => request<{ id: string }>("POST", "/photos", jpeg, { "Content-Type": "image/jpeg" }),

  facilitator: {
    state: (p: string) => request<FacilitatorState>("GET", "/facilitator/state", undefined, pin(p)),
    settings: (p: string, input: { simulator?: boolean; newAccountChain?: "on" | "off" | "alternate" }) =>
      request<FacilitatorState>("POST", "/facilitator/settings", input, pin(p)),
    setChain: (p: string, userId: number, showChain: boolean) =>
      request<FacilitatorState>("POST", `/facilitator/accounts/${userId}/chain`, { showChain }, pin(p)),
    reset: (p: string) => request<FacilitatorState>("POST", "/facilitator/reset", {}, pin(p)),
  },
};

export const photoUrl = (id: string): string => `/api/photos/${encodeURIComponent(id)}`;

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}
