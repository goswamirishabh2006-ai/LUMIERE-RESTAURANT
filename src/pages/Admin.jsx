import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Field, { fieldClass } from "../components/Field";
import Page from "../components/Page";
import AdminDataPanel from "./AdminDataPanel";
import { useSiteContent, useSiteContentRefresh } from "../hooks/useSiteContent";
import { useMenu } from "../hooks/useMenu";
import { ApiError, apiRequest, setAdminToken } from "../utils/api";
import { formatPrice } from "../utils/format";

const emptyForm = {
  id: "",
  name: "",
  category: "starters",
  price: "",
  summary: "",
  description: "",
  image: "",
  alt: "",
  notes: "",
  isAvailable: true,
  isFeatured: false,
  isPopular: false,
};

function formFromItem(item) {
  return {
    id: item._id,
    name: item.name,
    category: item.category,
    price: String(item.price),
    summary: item.summary || "",
    description: item.description,
    image: item.image || "",
    alt: item.alt || "",
    notes: (item.notes || []).join(", "),
    isAvailable: item.isAvailable,
    isFeatured: item.isFeatured,
    isPopular: item.isPopular,
  };
}

export default function Admin() {
  const [account, setAccount] = useState(null);
  const [activeSection, setActiveSection] = useState("overview");
  const [checking, setChecking] = useState(true);
  const [items, setItems] = useState([]);
  const [priceEdits, setPriceEdits] = useState({});
  const [loadingItems, setLoadingItems] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { categories } = useSiteContent();
  const refreshSiteContent = useSiteContentRefresh();
  const { refresh: refreshPublicMenu } = useMenu();

  const sections = [
    ["overview", "Overview"],
    ["menu", "Menu"],
    ["categories", "Categories"],
    ["tables", "Tables"],
    ["orders", "Orders"],
    ["reservations", "Reservations"],
    ["offers", "Offers"],
    ["payments", "Payments"],
    ["users", "Customers"],
    ["reviews", "Reviews"],
    ["messages", "Messages"],
    ["newsletter", "Newsletter"],
    ["settings", "Settings"],
    ["content", "Site Content"],
  ];

  const loadItems = useCallback(async () => {
    setLoadingItems(true);
    setError("");
    try {
      const response = await apiRequest("/menu?limit=100&includeUnavailable=true");
      setItems(response.data.items);
    } catch (requestError) {
      if (requestError.status === 401) {
        setAdminToken("");
        setAccount(null);
      }
      setError(requestError.message);
    } finally {
      setLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const response = await apiRequest("/auth/profile");
        if (active && response.data.account.role === "admin") {
          setAccount(response.data.account);
          await loadItems();
        }
      } catch (requestError) {
        if (active && requestError.status !== 401) setError(requestError.message);
      } finally {
        if (active) setChecking(false);
      }
    }
    checkSession();
    return () => {
      active = false;
    };
  }, [loadItems]);

  function updateForm(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  async function syncPublicViews() {
    await Promise.all([loadItems(), refreshSiteContent(), refreshPublicMenu()]);
  }

  async function logIn(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("/auth/admin/login", {
        method: "POST",
        body: { email: email.trim(), password },
      });
      if (response.data?.token) setAdminToken(response.data.token);
      setAccount(response.data.account);
      setPassword("");
      setNotice("Signed in securely.");
      await loadItems();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
      setChecking(false);
    }
  }

  async function logOut() {
    setBusy(true);
    setError("");
    try {
      await apiRequest("/auth/logout", { method: "POST" });
      setAdminToken("");
      setAccount(null);
      setItems([]);
      setForm(emptyForm);
      setNotice("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveItem(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const payload = {
      name: form.name.trim(),
      category: form.category,
      price: Number(form.price),
      summary: form.summary.trim(),
      description: form.description.trim(),
      image: form.image.trim(),
      alt: form.alt.trim(),
      notes: form.notes.split(",").map((note) => note.trim()).filter(Boolean),
      isAvailable: form.isAvailable,
      isFeatured: form.isFeatured,
      isPopular: form.isPopular,
    };
    try {
      const path = form.id ? `/menu/${form.id}` : "/menu";
      const response = await apiRequest(path, { method: form.id ? "PUT" : "POST", body: payload });
      setNotice(response.message);
      setForm(emptyForm);
      await syncPublicViews();
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.validationErrors.length) {
        setError(`${requestError.message}: ${requestError.validationErrors.map((item) => item.message).join(" ")}`);
      } else {
        setError(requestError.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleAvailability(item) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await apiRequest(`/menu/${item._id}`, {
        method: "PUT",
        body: { isAvailable: !item.isAvailable },
      });
      setNotice(`${item.name} marked ${!item.isAvailable ? "available" : "unavailable"}.`);
      await syncPublicViews();
      if (form.id === item._id) {
        setForm((prev) => ({ ...prev, isAvailable: response.data.item.isAvailable }));
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveQuickPrice(item) {
    const nextPrice = Number(priceEdits[item._id]);
    if (!Number.isFinite(nextPrice) || nextPrice < 0) {
      setError("Enter a valid positive price.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/menu/${item._id}`, {
        method: "PUT",
        body: { price: nextPrice },
      });
      setNotice(`Updated price for ${item.name} to ${formatPrice(nextPrice)}.`);
      setPriceEdits((prev) => {
        const next = { ...prev };
        delete next[item._id];
        return next;
      });
      await syncPublicViews();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Delete “${item.name}” from the menu? This cannot be undone.`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await apiRequest(`/menu/${item._id}`, { method: "DELETE" });
      setNotice(response.message);
      if (form.id === item._id) setForm(emptyForm);
      await syncPublicViews();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page title="Restaurant Administration">
      <section className="min-h-screen bg-cream px-5 pt-32 pb-20 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 flex flex-col gap-4 border-b border-beige pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[0.7rem] tracking-[0.28em] text-gold uppercase">LUMIÈRE · Administration</p>
              <h1 className="mt-2 font-serif text-4xl text-ink md:text-5xl">Restaurant administration</h1>
              <p className="mt-3 text-sm text-muted">Manage menu items, categories, tables, reservations, orders, customers, offers, and settings.</p>
            </div>
            <Link to="/menu" className="text-sm text-ink underline decoration-gold underline-offset-4">
              View public menu
            </Link>
          </div>

          {error ? <p className="mb-5 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p> : null}
          {notice ? <p className="mb-5 border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900" role="status">{notice}</p> : null}

          {checking ? (
            <p className="py-12 text-center text-sm text-muted" role="status">Checking administrator access…</p>
          ) : !account ? (
            <div className="surface-card mx-auto max-w-lg p-6 md:p-8">
              <h2 className="font-serif text-3xl text-ink">Administrator sign in</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Use the account provisioned by the site owner. Administrator access is not available through public sign-up.
              </p>
              <form className="mt-6 grid gap-5" onSubmit={logIn}>
                <Field label="Email address">
                  <input
                    type="email"
                    name="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="username"
                    required
                    className={fieldClass}
                  />
                </Field>
                <Field label="Password">
                  <input
                    type="password"
                    name="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                    className={fieldClass}
                  />
                </Field>
                <button
                  type="submit"
                  disabled={busy}
                  className="bg-ink px-6 py-3.5 text-[0.72rem] tracking-[0.2em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:opacity-60"
                >
                  {busy ? "Signing in…" : "Sign in"}
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="surface-card mb-6 flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-ink">Signed in as <strong>{account.name}</strong> · {account.email}</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={logOut}
                  className="self-start text-[0.68rem] tracking-[0.18em] text-ink uppercase underline decoration-gold underline-offset-4 disabled:opacity-60 sm:self-auto"
                >
                  Sign out
                </button>
              </div>

              <nav aria-label="Administration sections" className="mb-8 flex flex-wrap gap-2 border-b border-beige pb-4">
                {sections.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={activeSection === id}
                    onClick={() => setActiveSection(id)}
                    className={`shrink-0 border px-3.5 py-2 text-xs transition ${
                      activeSection === id ? "border-ink bg-ink text-ivory" : "border-beige bg-ivory text-ink hover:border-gold"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </nav>

              {activeSection === "menu" ? (
                <div className="grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr]">
                  <form className="surface-card grid gap-5 p-6 md:p-8" onSubmit={saveItem}>
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-serif text-3xl text-ink">{form.id ? "Edit dish" : "Add a dish"}</h2>
                      {form.id ? (
                        <button type="button" onClick={() => setForm(emptyForm)} className="text-xs text-stone underline">
                          Cancel edit
                        </button>
                      ) : null}
                    </div>
                    <Field label="Dish name">
                      <input name="name" value={form.name} onChange={updateForm} required minLength={2} maxLength={120} className={fieldClass} />
                    </Field>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field label="Category">
                        <select name="category" value={form.category} onChange={updateForm} className={fieldClass}>
                          {categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
                        </select>
                      </Field>
                      <Field label="Price (INR)">
                        <input name="price" type="number" min="0" max="100000" step="1" value={form.price} onChange={updateForm} required className={fieldClass} />
                      </Field>
                    </div>
                    <Field label="Short summary">
                      <input name="summary" value={form.summary} onChange={updateForm} maxLength={300} className={fieldClass} />
                    </Field>
                    <Field label="Full description">
                      <textarea name="description" rows={4} value={form.description} onChange={updateForm} required minLength={10} maxLength={2000} className={fieldClass} />
                    </Field>
                    <Field label="HTTPS image URL or local path">
                      <input name="image" value={form.image} onChange={updateForm} maxLength={500} placeholder="https://… or /images/dish.jpg" className={fieldClass} />
                    </Field>
                    <Field label="Image alt text">
                      <input name="alt" value={form.alt} onChange={updateForm} maxLength={300} className={fieldClass} />
                    </Field>
                    <Field label="Dietary / menu notes (comma-separated)">
                      <input name="notes" value={form.notes} onChange={updateForm} placeholder="Vegetarian, Contains nuts" className={fieldClass} />
                    </Field>
                    <div className="grid gap-3 text-sm text-ink sm:grid-cols-2">
                      {[
                        ["isAvailable", "Available to guests"],
                        ["isFeatured", "Chef's special"],
                        ["isPopular", "Popular"],
                      ].map(([name, label]) => (
                        <label key={name} className="flex items-center gap-3">
                          <input type="checkbox" name={name} checked={form[name]} onChange={updateForm} className="accent-[#b58a4b]" />
                          {label}
                        </label>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="bg-ink px-6 py-3.5 text-[0.72rem] tracking-[0.2em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:opacity-60"
                    >
                      {busy ? "Saving…" : form.id ? "Save changes" : "Add to menu"}
                    </button>
                  </form>

                  <section aria-labelledby="menu-items-heading">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <h2 id="menu-items-heading" className="font-serif text-3xl text-ink">Current dishes ({items.length})</h2>
                      <button type="button" onClick={loadItems} disabled={loadingItems} className="text-xs text-ink underline decoration-gold underline-offset-4 disabled:opacity-50">
                        {loadingItems ? "Refreshing…" : "Refresh"}
                      </button>
                    </div>
                    {loadingItems && items.length === 0 ? (
                      <p className="border border-beige bg-ivory p-6 text-sm text-muted" role="status">Loading menu items…</p>
                    ) : items.length ? (
                      <ul className="space-y-3">
                        {items.map((item) => (
                          <li key={item._id} className="flex flex-col gap-3 border border-beige bg-ivory p-4">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-serif text-xl text-ink">{item.name}</p>
                                  <span className={`rounded-full border px-2 py-0.5 text-[0.62rem] uppercase ${item.isAvailable ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-300 bg-red-50 text-red-800"}`}>
                                    {item.isAvailable ? "Available" : "Unavailable"}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-stone">
                                  {categories.find((category) => category.id === item.category)?.label || item.category}
                                  {" · "}{formatPrice(item.price)}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-xs">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void toggleAvailability(item)}
                                  className="border border-beige bg-white px-2.5 py-1.5 text-ink hover:border-gold disabled:opacity-50"
                                >
                                  {item.isAvailable ? "Mark Unavailable" : "Mark Available"}
                                </button>
                                <button type="button" onClick={() => setForm(formFromItem(item))} className="text-ink underline decoration-gold underline-offset-4">
                                  Edit
                                </button>
                                <button type="button" onClick={() => deleteItem(item)} disabled={busy} className="text-red-700 underline decoration-red-300 underline-offset-4 disabled:opacity-50">
                                  Delete
                                </button>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 border-t border-beige/60 pt-2.5 text-xs">
                              <span className="text-stone">Quick price (₹):</span>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={priceEdits[item._id] ?? item.price}
                                onChange={(e) => setPriceEdits((prev) => ({ ...prev, [item._id]: e.target.value }))}
                                className="w-24 border border-beige bg-white px-2 py-1 text-xs"
                              />
                              {priceEdits[item._id] !== undefined && Number(priceEdits[item._id]) !== item.price ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void saveQuickPrice(item)}
                                  className="bg-ink px-3 py-1 text-[0.65rem] text-ivory uppercase hover:bg-gold hover:text-ink"
                                >
                                  Save Price
                                </button>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="border border-beige bg-ivory p-6 text-sm text-muted">No menu items are saved yet.</p>
                    )}
                  </section>
                </div>
              ) : (
                <AdminDataPanel key={activeSection} section={activeSection} onSyncPublic={() => void syncPublicViews()} />
              )}
            </>
          )}
        </div>
      </section>
    </Page>
  );
}
