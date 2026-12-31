// Lumticket API client for the customer-facing site.
// All calls go through the /lum-api proxy defined in next.config.ts (no CORS issues).

export const API_BASE = "/lum-api";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/* --------------------------------- transport -------------------------------- */

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const { method = "GET", body } = options;
  const token = customerToken();
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, payload?.error ?? `Request failed (${res.status})`, str(payload?.code));
  }
  return payload as T;
}

/* ---------------------------------- catalog --------------------------------- */

export type ListingKind = "event" | "bus";

/** One buyable thing — an event, a bus route, or an operator-published bus/flight/tourism product. */
export interface Listing {
  key: string;
  kind: ListingKind; // maps to the booking `kind` the API accepts
  group: "Events" | "Buses" | "Travel & Tourism";
  title: string;
  subtitle?: string;
  operator?: string;
  place?: string;
  startsAt?: string; // fixed date/time (events); undefined => customer picks a travel date
  fromPrice: number;
  currency: string;
  status: string;
  meta: string[]; // small facts shown on the card (duration, rating, departures...)
  eventId?: number;
  /** bus_routes.id — set on bus routes; buying one means picking a departure and seats. */
  routeId?: number;
  /** Poster / flyer uploaded by the business owner (absolute URL, or undefined). */
  image?: string;
  /** Ticket tiers from the catalog (General / VIP ...). Only listings with tiers can be bought online. */
  tiers?: Tier[];
  maxPerUser?: number;
}

export interface Tier {
  id: number; // ticket_types.id — what the checkout endpoint takes
  name: string;
  price: number;
  currency: string;
  remaining?: number;
  perks: string[];
}

type Raw = Record<string, unknown>;

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;
const num = (v: unknown): number | undefined => {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
};

function toArray(data: unknown, ...keys: string[]): Raw[] {
  if (Array.isArray(data)) return data as Raw[];
  if (data && typeof data === "object") {
    for (const k of [...keys, "data", "items", "results"]) {
      const v = (data as Raw)[k];
      if (Array.isArray(v)) return v as Raw[];
    }
  }
  return [];
}

/** The API returns posters as `/api/events/:id/poster?v=…`; go through the same-origin proxy. */
function posterUrl(v: unknown): string | undefined {
  const url = str(v);
  if (!url) return undefined;
  if (url.startsWith("/")) return `${API_BASE}${url}`;
  return /^https:\/\//i.test(url) ? url : undefined;
}

function normalizeEvent(e: Raw): Listing {
  const category = (str(e.category) ?? "event").toLowerCase();
  const isBus = category === "bus";
  const group = isBus ? "Buses" : category === "event" ? "Events" : "Travel & Tourism";
  const meta: string[] = [];
  const organizer = str(e.organizer);
  if (organizer) meta.push(organizer);
  const rawTiers = toArray(e, "tickets", "tiers");
  const tiers: Tier[] = rawTiers
    .map((t) => ({
      id: num(t.id) ?? 0,
      name: str(t.name) ?? "Ticket",
      price: num(t.price) ?? 0,
      currency: str(t.currency) ?? str(e.currency) ?? "MWK",
      remaining: num(t.remaining),
      perks: Array.isArray(t.perks) ? (t.perks as unknown[]).filter((p): p is string => typeof p === "string") : [],
    }))
    .filter((t) => t.id > 0 && t.price > 0 && (t.remaining === undefined || t.remaining > 0));
  return {
    eventId: num(e.id),
    image: posterUrl(e.image),
    maxPerUser: num(e.maxPerUser),
    tiers: tiers.length ? tiers : undefined,
    key: `event-${e.id}`,
    kind: isBus ? "bus" : "event",
    group,
    title: str(e.title) ?? "Untitled",
    subtitle: str(e.subtitle),
    operator: organizer,
    place: str(e.location),
    startsAt: str(e.startsAt),
    fromPrice: num(e.fromPrice) ?? 0,
    currency: str(e.currency) ?? "MWK",
    status: str(e.status) ?? "on-sale",
    meta,
  };
}

function normalizeRoute(r: Raw): Listing {
  const origin = str(r.origin) ?? "";
  const destination = str(r.destination) ?? "";
  const operator = str(r.businessName) ?? str(r.operator) ?? str(r.operatorName);
  const meta: string[] = [];
  const duration = str(r.duration) ?? (num(r.durationMinutes) ? `${Math.round(num(r.durationMinutes)! / 60)}h` : undefined);
  if (duration) meta.push(duration);
  const perDay = num(r.departuresPerDay);
  if (perDay) meta.push(`${perDay} departures/day`);
  const rating = num(r.rating);
  if (rating) meta.push(`★ ${rating.toFixed(1)}`);
  return {
    routeId: num(r.id),
    image: posterUrl(r.image),
    key: `route-${r.id ?? `${origin}-${destination}-${operator}`}`,
    kind: "bus",
    group: "Buses",
    title: origin && destination ? `${origin} → ${destination}` : (str(r.title) ?? "Bus route"),
    subtitle: operator,
    operator,
    place: origin ? `Departs ${origin}` : undefined,
    startsAt: undefined,
    fromPrice: num(r.fromPrice) ?? 0,
    currency: str(r.currency) ?? "MWK",
    status: str(r.status) ?? "on-sale",
    meta,
  };
}

export async function fetchEvents(): Promise<Listing[]> {
  const data = await request<unknown>("/api/catalog/events");
  return toArray(data, "events").map(normalizeEvent);
}

export async function fetchRoutes(): Promise<Listing[]> {
  const data = await request<unknown>("/api/catalog/routes");
  const routes = toArray(data, "routes").map(normalizeRoute);
  // Keep only bus routes that have at least one open departure. Also use the
  // uploaded bus/trip image from the first upcoming departure when needed.
  const checked = await Promise.all(
    routes.map(async (route) => {
      if (route.routeId === undefined) return null;
      try {
        const departures = await fetchDepartures(route.routeId);
        if (departures.length === 0) return null;
        if (!route.image) {
          const first = departures.find((d) => d.image);
          if (first?.image) route.image = first.image;
        }
        return route;
      } catch {
        /* hide routes whose departures cannot be checked */
        return null;
      }
    }),
  );
  return checked.filter((route): route is Listing => route !== null);
}

/* ------------------------------ bus departures ------------------------------ */

export interface Departure {
  id: number; // schedules.id
  departureAt: string;
  seatsTotal: number;
  seatsLeft: number;
  price: number; // per seat
  currency: string;
  duration?: string;
  /** Uploaded trip photo (business owner's image, or the assigned bus photo), proxied. */
  image?: string;
}

export interface SeatMap {
  seatsTotal: number;
  taken: string[]; // seat numbers that are sold or being paid for
  seatsFree: number;
  maxPerOrder: number;
}

/** Upcoming departures for a bus route (GET /api/catalog/schedules). */
export async function fetchDepartures(routeId: number): Promise<Departure[]> {
  const data = await request<unknown>(`/api/catalog/schedules?routeId=${routeId}`);
  return toArray(data, "schedules")
    .map((r) => ({
      id: num(r.id) ?? 0,
      departureAt: str(r.departureAt) ?? "",
      seatsTotal: num(r.seatsTotal) ?? 0,
      seatsLeft: num(r.seatsLeft) ?? 0,
      price: num(r.price) ?? 0,
      currency: str(r.currency) ?? "MWK",
      duration: str(r.duration),
      image: posterUrl(r.image),
    }))
    .filter((d) => d.id > 0 && d.departureAt && d.price > 0);
}

/** Live seat map of one departure (GET /api/catalog/schedules/:id/seats). */
export async function fetchSeatMap(scheduleId: number): Promise<SeatMap> {
  const d = await request<Raw>(`/api/catalog/schedules/${scheduleId}/seats`);
  return {
    seatsTotal: num(d.seatsTotal) ?? 0,
    taken: Array.isArray(d.taken) ? (d.taken as unknown[]).map(String) : [],
    seatsFree: num(d.seatsFree) ?? 0,
    maxPerOrder: num(d.maxPerOrder) ?? 1,
  };
}

/* --------------------------------- payments --------------------------------- */

export type PayMethod = "tnm" | "airtel" | "card";

export interface TicketBooking {
  reference: string; // LMT-EVT-… — also the QR payload
  title?: string;
  scheduledFor?: string;
  amount?: number;
  quantity?: number;
  status?: string;
  detail?: string; // e.g. "Seat 3, 4 · Operator"
  tickets?: { reference: string; seat?: string }[]; // one unique QR reference per purchased event ticket
}

export interface CheckoutStart {
  paymentId: number;
  /** Lets this buyer (and only them) poll the payment without an account. */
  accessToken: string;
  checkoutUrl?: string; // set when the buyer finishes on PayChangu's secure page (card, or hosted mobile money)
}

/**
 * GET /api/checkout/config. `hosted: true` means PayChangu can't send a mobile money PIN prompt directly
 * right now, so the buyer pays on PayChangu's secure page (mobile money or card) and we don't ask for a
 * number. If the config can't be read we use the hosted page, which always works.
 */
export async function getCheckoutConfig(): Promise<{ hosted: boolean }> {
  try {
    const data = await request<Raw>("/api/checkout/config");
    if (typeof data.hosted === "boolean") return { hosted: data.hosted };
  } catch {
    /* fall through */
  }
  return { hosted: true };
}

/* ------------------------------ email confirmation ----------------------------- */

export interface EmailChallenge {
  challengeToken: string;
  /** True when a temporary password was sent with the code. */
  passwordSent?: boolean;
  maskedEmail: string;
  expiresIn: number; // seconds the code stays valid
}

export interface ConfirmedEmail {
  email: string;
  /** Proof the buyer controls `email`. Checkout requires it; the ticket is sent to that address. */
  emailToken: string;
}

/** POST /api/checkout/email: emails a 6-digit code to the address the buyer typed. */
export async function sendEmailCode(email: string): Promise<EmailChallenge> {
  const data = await request<Raw>("/api/checkout/email", { method: "POST", body: { email } });
  const challengeToken = str(data.challengeToken);
  if (!challengeToken) throw new ApiError(502, "We couldn't send the confirmation email. Please try again.");
  return {
    challengeToken,
    maskedEmail: str(data.maskedEmail) ?? "your email",
    expiresIn: num(data.expiresIn) ?? 600,
    passwordSent: data.passwordSent === true,
  };
}

/** POST /api/checkout/email/confirm: checks the code and returns the proof checkout needs. */
export async function confirmEmailCode(challengeToken: string, code: string): Promise<ConfirmedEmail & { expiresIn: number }> {
  const data = await request<Raw>("/api/checkout/email/confirm", { method: "POST", body: { challengeToken, code } });
  const email = str(data.email);
  const emailToken = str(data.emailToken);
  if (!email || !emailToken) throw new ApiError(502, "Confirmation response was incomplete. Please try again.");
  return { email, emailToken, expiresIn: num(data.expiresIn) ?? 1800 };
}

// Remembered for this browser tab only, so buying a second ticket doesn't mean confirming again.
const CONFIRMED_KEY = "lum-confirmed-email";

export function loadConfirmedEmail(): ConfirmedEmail | null {
  try {
    const raw = sessionStorage.getItem(CONFIRMED_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { email?: string; emailToken?: string; until?: number };
    if (!v.email || !v.emailToken || !v.until || v.until < Date.now()) {
      sessionStorage.removeItem(CONFIRMED_KEY);
      return null;
    }
    return { email: v.email, emailToken: v.emailToken };
  } catch {
    return null;
  }
}

export function saveConfirmedEmail(c: ConfirmedEmail, expiresInSeconds: number) {
  try {
    sessionStorage.setItem(CONFIRMED_KEY, JSON.stringify({ ...c, until: Date.now() + (expiresInSeconds - 60) * 1000 }));
  } catch {
    /* storage unavailable: the buyer just confirms again next time */
  }
}

export function clearConfirmedEmail() {
  try {
    sessionStorage.removeItem(CONFIRMED_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * POST /api/checkout/tickets. No account: the buyer confirms their email first (see above) and the API
 * sends the ticket to that confirmed address. The server prices the order from the ticket type and decides
 * which business is paid; we only say what we want and how we'll pay. With no method the buyer pays on
 * PayChangu's secure page.
 */
export async function startTicketCheckout(input: {
  emailToken?: string;
  ticketTypeId: number;
  quantity: number;
  method?: PayMethod;
  phone?: string;
}): Promise<CheckoutStart> {
  const data = await request<Raw>("/api/checkout/tickets", { method: "POST", body: input });
  return parseStart(data);
}

/**
 * POST /api/checkout/bus. The server prices the order (fare x seats), re-checks that every chosen seat
 * is still free and holds them for a few minutes while the buyer pays.
 */
export async function startBusCheckout(input: {
  emailToken?: string;
  scheduleId: number;
  seats: string[];
  method?: PayMethod;
  phone?: string;
}): Promise<CheckoutStart> {
  const data = await request<Raw>("/api/checkout/bus", { method: "POST", body: input });
  return parseStart(data);
}

function parseStart(data: Raw): CheckoutStart {
  const paymentId = num(data.paymentId);
  const accessToken = str(data.accessToken);
  if (paymentId === undefined || !accessToken) throw new ApiError(502, "Payment started but the response was incomplete. Please try again.");
  return { paymentId, accessToken, checkoutUrl: str(data.checkoutUrl) };
}

/**
 * Polls GET /api/checkout/tickets/:paymentId until the API has verified the payment with PayChangu and
 * issued the booking, or the payment fails / we time out. The API emails the ticket itself; `emailed`
 * says whether that copy went out.
 */
export async function waitForTicket(
  paymentId: number,
  accessToken: string,
  opts: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<
  | { outcome: "issued"; booking: TicketBooking; emailed: boolean }
  | { outcome: "failed" | "timeout" | "sold-out" }
> {
  const { timeoutMs = 300_000, intervalMs = 3_000 } = opts;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, intervalMs));
    try {
      const data = await request<Raw>(`/api/checkout/tickets/${paymentId}?token=${encodeURIComponent(accessToken)}`);
      const status = str(data.status);
      if (status === "failed") return { outcome: "failed" };
      if (status === "succeeded") {
        if (data.problem === "sold-out") return { outcome: "sold-out" };
        const b = data.booking as Raw | undefined;
        const reference = b && str(b.reference);
        if (b && reference) {
          return {
            outcome: "issued",
            emailed: data.emailed === true,
            booking: {
              reference,
              title: str(b.title),
              scheduledFor: str(b.scheduledFor),
              amount: num(b.amount),
              quantity: num(b.quantity),
              status: str(b.status),
              detail: str(b.detail),
              tickets: Array.isArray(data.tickets)
                ? data.tickets.reduce<{ reference: string; seat?: string }[]>(
                    (validTickets, t) => {
                      const rawTicket = t as Raw;
                      const ticketReference = str(rawTicket.reference);
                      if (!ticketReference) return validTickets;

                      const seat = str(rawTicket.seat);
                      validTickets.push(
                        seat
                          ? { reference: ticketReference, seat }
                          : { reference: ticketReference },
                      );
                      return validTickets;
                    },
                    [],
                  )
                : [],
            },
          };
        }
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 404)) throw err;
      /* transient network/server error — keep polling */
    }
  }
  return { outcome: "timeout" };
}

/* ------------------------- customer account (email / Google) ------------------------- */

const CUSTOMER_TOKEN_KEY = "lum-customer-token";
const CUSTOMER_REFRESH_KEY = "lum-customer-refresh";

export interface Customer {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  country: string | null;
  avatar: string | null;
  provider: "email" | "google";
  emailVerified: boolean;
  mustChangePassword: boolean;
  preferences: CustomerPreferences;
  createdAt?: string;
}

export interface CustomerPreferences {
  currency?: string;
  language?: string;
  smsUpdates?: boolean;
  emailUpdates?: boolean;
  departureReminders?: boolean;
}

export interface CustomerSession {
  token: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn?: number;
  customer: Customer;
  isNewAccount?: boolean;
}

export interface CustomerBooking {
  id: number;
  reference: string;
  kind: string;
  title: string;
  detail: string | null;
  scheduledFor: string;
  amount: number;
  currency: string;
  status: string;
  quantity: number | null;
  createdAt?: string;
}

export function customerToken(): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(CUSTOMER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function customerRefreshToken(): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(CUSTOMER_REFRESH_KEY);
  } catch {
    return null;
  }
}

export function saveCustomerSession(session: { token: string; refreshToken?: string }) {
  try {
    window.localStorage.setItem(CUSTOMER_TOKEN_KEY, session.token);
    if (session.refreshToken) window.localStorage.setItem(CUSTOMER_REFRESH_KEY, session.refreshToken);
  } catch {
    /* storage unavailable */
  }
}

export function clearCustomerSession() {
  try {
    window.localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    window.localStorage.removeItem(CUSTOMER_REFRESH_KEY);
  } catch {
    /* ignore */
  }
}

function parseCustomerSession(data: Raw): CustomerSession {
  const token = str(data.token);
  const refreshToken = str(data.refreshToken) ?? "";
  const rawCustomer = data.customer as Raw | undefined;
  if (!token || !rawCustomer) throw new ApiError(502, "Sign-in response was incomplete. Please try again.");
  return {
    token,
    refreshToken,
    expiresIn: num(data.expiresIn) ?? 0,
    refreshExpiresIn: num(data.refreshExpiresIn),
    isNewAccount: data.isNewAccount === true,
    customer: {
      id: num(rawCustomer.id) ?? 0,
      name: str(rawCustomer.name) ?? "Customer",
      email: str(rawCustomer.email) ?? null,
      phone: str(rawCustomer.phone) ?? null,
      country: str(rawCustomer.country) ?? null,
      avatar: str(rawCustomer.avatar) ?? null,
      provider: rawCustomer.provider === "google" ? "google" : "email",
      emailVerified: rawCustomer.emailVerified === true,
      mustChangePassword: rawCustomer.mustChangePassword === true,
      preferences: (rawCustomer.preferences as CustomerPreferences | undefined) ?? {},
      createdAt: str(rawCustomer.createdAt),
    },
  };
}

/** POST /api/customer-auth/email/start — sends the 6-digit sign-in/sign-up code. */
export async function startCustomerEmailCode(email: string): Promise<EmailChallenge & { devCode?: string }> {
  const data = await request<Raw>("/api/customer-auth/email/start", { method: "POST", body: { email } });
  const challengeToken = str(data.challengeToken);
  if (!challengeToken) throw new ApiError(502, "We couldn't send the sign-in code. Please try again.");
  return {
    challengeToken,
    maskedEmail: str(data.maskedEmail) ?? "your email",
    expiresIn: num(data.expiresIn) ?? 600,
    ...(str(data.devCode) ? { devCode: str(data.devCode) } : {}),
  };
}

/** POST /api/customer-auth/email/verify — confirms the code; creates the account on first use. */
export async function verifyCustomerEmailCode(input: {
  challengeToken: string;
  code: string;
  name?: string;
  phone?: string;
}): Promise<CustomerSession> {
  const data = await request<Raw>("/api/customer-auth/email/verify", { method: "POST", body: input });
  return parseCustomerSession(data);
}

/** POST /api/customer-auth/password/signup — creates an email and password account. */
export async function signUpCustomerWithPassword(input: {
  email: string;
  password: string;
  name?: string;
}): Promise<CustomerSession> {
  const data = await request<Raw>("/api/customer-auth/password/signup", { method: "POST", body: input });
  return parseCustomerSession(data);
}

/** POST /api/customer-auth/password/login — signs in with email and password. */
export async function signInCustomerWithPassword(input: {
  email: string;
  password: string;
}): Promise<CustomerSession> {
  const data = await request<Raw>("/api/customer-auth/password/login", { method: "POST", body: input });
  return parseCustomerSession(data);
}

/** POST /api/customer-auth/password/change — sets a new password for the signed-in customer. */
export async function changeCustomerPassword(input: {
  currentPassword?: string;
  newPassword: string;
}): Promise<Customer> {
  const data = await request<Raw>("/api/customer-auth/password/change", { method: "POST", body: input });
  const raw = data.customer as Raw | undefined;
  if (!raw) throw new ApiError(502, "Password update was incomplete.");
  return parseCustomerSession({ token: customerToken() ?? "x", customer: raw }).customer;
}

/** GET /api/customer-auth/me — refreshes the signed-in customer profile. */
export async function fetchCustomerMe(): Promise<Customer> {
  const data = await request<Raw>("/api/customer-auth/me");
  const raw = data.customer as Raw | undefined;
  if (!raw) throw new ApiError(401, "Sign in to continue");
  return parseCustomerSession({ token: customerToken() ?? "x", customer: raw }).customer;
}

/** PATCH /api/customer-auth/me — saves profile details or preferences. */
export async function updateCustomerMe(patch: {
  name?: string;
  phone?: string;
  country?: string;
  preferences?: CustomerPreferences;
}): Promise<Customer> {
  const data = await request<Raw>("/api/customer-auth/me", { method: "PATCH", body: patch });
  const raw = data.customer as Raw | undefined;
  if (!raw) throw new ApiError(502, "Profile update was incomplete.");
  return parseCustomerSession({ token: customerToken() ?? "x", customer: raw }).customer;
}

/** POST /api/customer-auth/logout — client also drops its tokens. */
export async function logoutCustomer(): Promise<void> {
  await request<Raw>("/api/customer-auth/logout", { method: "POST" }).catch(() => null);
}

/** DELETE /api/customer-auth/me — closes the account and clears its sign-in details. */
export async function deleteCustomerAccount(): Promise<void> {
  await request<Raw>("/api/customer-auth/me", { method: "DELETE" });
}

/** GET /api/customer-auth/bookings — this customer's bookings (including guest bookings by email). */
export async function fetchCustomerBookings(): Promise<CustomerBooking[]> {
  const data = await request<unknown>("/api/customer-auth/bookings");
  return toArray(data, "bookings")
    .map((b) => ({
      id: num(b.id) ?? 0,
      reference: str(b.reference) ?? "",
      kind: str(b.kind) ?? "bus",
      title: str(b.title) ?? "Booking",
      detail: str(b.detail) ?? null,
      scheduledFor: str(b.scheduledFor) ?? "",
      amount: num(b.amount) ?? 0,
      currency: str(b.currency) ?? "MWK",
      status: str(b.status) ?? "upcoming",
      quantity: num(b.quantity) ?? null,
      createdAt: str(b.createdAt),
    }))
    .filter((b) => b.id > 0 && b.reference);
}

/** POST /api/bookings/lookup — guest lookup by reference + email or phone used at checkout. */
export async function lookupGuestBooking(reference: string, contact: string): Promise<CustomerBooking> {
  const data = await request<Raw>("/api/bookings/lookup", {
    method: "POST",
    body: { reference, contact },
  });
  const b = data.booking as Raw | undefined;
  if (!b || !str(b.reference)) throw new ApiError(404, "No booking matches that reference and contact.");
  return {
    id: num(b.id) ?? 0,
    reference: str(b.reference)!,
    kind: str(b.kind) ?? "bus",
    title: str(b.title) ?? "Booking",
    detail: str(b.detail) ?? null,
    scheduledFor: str(b.scheduledFor) ?? "",
    amount: num(b.amount) ?? 0,
    currency: str(b.currency) ?? "MWK",
    status: str(b.status) ?? "upcoming",
    quantity: num(b.quantity) ?? null,
  };
}

/** Same-origin API URL that starts Google OAuth for customer accounts. */
export const CUSTOMER_GOOGLE_START_URL = `${API_BASE}/api/customer-auth/google/start`;

/* --------------------------------- helpers ---------------------------------- */

export function formatMoney(amount: number, currency: string) {
  return `${currency} ${amount.toLocaleString("en-US")}`;
}
