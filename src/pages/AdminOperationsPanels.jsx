import { useState } from "react";
import Field, { fieldClass } from "../components/Field";
import { apiRequest } from "../utils/api";
import { formatPrice } from "../utils/format";

export function CategoriesPanel({ listData, busy, runAction, onSyncPublic }) {
  const [form, setForm] = useState({ id: "", label: "", slug: "", description: "", displayOrder: "0", isActive: true });

  async function saveCategory(e) {
    e.preventDefault();
    const payload = {
      label: form.label.trim(),
      slug: form.slug.trim() || undefined,
      description: form.description.trim(),
      displayOrder: Number(form.displayOrder || 0),
      isActive: form.isActive,
    };
    await runAction(async () => {
      const res = await apiRequest(form.id ? `/admin/categories/${form.id}` : "/admin/categories", {
        method: form.id ? "PUT" : "POST",
        body: payload,
      });
      setForm({ id: "", label: "", slug: "", description: "", displayOrder: "0", isActive: true });
      if (onSyncPublic) onSyncPublic();
      return res;
    }, "Category saved");
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr]">
      <form onSubmit={saveCategory} className="surface-card grid gap-4 p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-2xl">{form.id ? "Edit category" : "Add category"}</h3>
          {form.id ? (
            <button type="button" onClick={() => setForm({ id: "", label: "", slug: "", description: "", displayOrder: "0", isActive: true })} className="text-xs underline">
              Cancel
            </button>
          ) : null}
        </div>
        <Field label="Category label">
          <input required value={form.label} onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))} className={fieldClass} placeholder="e.g. Seafood" />
        </Field>
        {!form.id ? (
          <Field label="Slug (optional)">
            <input value={form.slug} onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))} className={fieldClass} placeholder="seafood" />
          </Field>
        ) : null}
        <Field label="Description">
          <input value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className={fieldClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Display order">
            <input type="number" min="0" value={form.displayOrder} onChange={(e) => setForm((p) => ({ ...p, displayOrder: e.target.value }))} className={fieldClass} />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} className="accent-[#b58a4b]" />
            Active on website
          </label>
        </div>
        <button type="submit" disabled={busy} className="bg-ink px-5 py-3 text-xs tracking-[0.18em] text-ivory uppercase hover:bg-gold hover:text-ink disabled:opacity-50">
          {busy ? "Saving…" : form.id ? "Update Category" : "Create Category"}
        </button>
      </form>

      <div className="space-y-3">
        {listData.map((cat) => (
          <div key={cat._id} className="surface-card flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <p className="font-serif text-xl">{cat.label} <span className="font-mono text-xs text-stone">({cat.slug})</span></p>
              <p className="text-xs text-stone">Order: {cat.displayOrder} · Dishes: {cat.itemCount || 0} · {cat.isActive ? "Active" : "Hidden"}</p>
            </div>
            <div className="flex gap-3 text-xs">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    const res = await apiRequest(`/admin/categories/${cat._id}`, { method: "PUT", body: { isActive: !cat.isActive } });
                    if (onSyncPublic) onSyncPublic();
                    return res;
                  }, "Category status updated")
                }
                className="border border-beige px-2.5 py-1 hover:border-gold"
              >
                {cat.isActive ? "Hide" : "Activate"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    id: cat._id,
                    label: cat.label,
                    slug: cat.slug,
                    description: cat.description || "",
                    displayOrder: String(cat.displayOrder || 0),
                    isActive: cat.isActive,
                  })
                }
                className="underline decoration-gold underline-offset-4"
              >
                Edit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Delete category "${cat.label}"?`)) {
                    void runAction(async () => {
                      const res = await apiRequest(`/admin/categories/${cat._id}`, { method: "DELETE" });
                      if (onSyncPublic) onSyncPublic();
                      return res;
                    }, "Category deleted");
                  }
                }}
                className="text-red-700 underline decoration-red-300 underline-offset-4"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TablesPanel({ listData, busy, runAction }) {
  const emptyTable = { id: "", tableCode: "", name: "", tableTypeId: "four_seater", capacity: "4", price: "2100", zone: "Main Dining", description: "", isActive: true };
  const [form, setForm] = useState(emptyTable);

  async function saveTable(e) {
    e.preventDefault();
    const payload = {
      tableCode: form.tableCode.trim().toUpperCase(),
      name: form.name.trim(),
      tableTypeId: form.tableTypeId.trim().toLowerCase(),
      capacity: Number(form.capacity),
      price: Number(form.price),
      zone: form.zone.trim(),
      description: form.description.trim(),
      isActive: form.isActive,
    };
    await runAction(async () => {
      const res = await apiRequest(form.id ? `/admin/tables/${form.id}` : "/admin/tables", {
        method: form.id ? "PUT" : "POST",
        body: payload,
      });
      setForm(emptyTable);
      return res;
    }, "Table saved");
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr]">
      <form onSubmit={saveTable} className="surface-card grid gap-4 p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-2xl">{form.id ? "Edit table" : "Add table"}</h3>
          {form.id ? <button type="button" onClick={() => setForm(emptyTable)} className="text-xs underline">Cancel</button> : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Table code">
            <input required value={form.tableCode} onChange={(e) => setForm((p) => ({ ...p, tableCode: e.target.value }))} placeholder="T8" className={fieldClass} />
          </Field>
          <Field label="Zone">
            <input value={form.zone} onChange={(e) => setForm((p) => ({ ...p, zone: e.target.value }))} placeholder="Window / Main Dining" className={fieldClass} />
          </Field>
        </div>
        <Field label="Table display name">
          <input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Terrace Table 8" className={fieldClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Capacity (guests)">
            <input required type="number" min="1" max="12" value={form.capacity} onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))} className={fieldClass} />
          </Field>
          <Field label="Booking tariff (₹)">
            <input required type="number" min="1" value={form.price} onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))} className={fieldClass} />
          </Field>
        </div>
        <Field label="Table type key">
          <input value={form.tableTypeId} onChange={(e) => setForm((p) => ({ ...p, tableTypeId: e.target.value }))} placeholder="two_seater / four_seater" className={fieldClass} />
        </Field>
        <Field label="Description">
          <input value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className={fieldClass} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} className="accent-[#b58a4b]" />
          Available for reservations
        </label>
        <button type="submit" disabled={busy} className="bg-ink px-5 py-3 text-xs tracking-[0.18em] text-ivory uppercase hover:bg-gold hover:text-ink disabled:opacity-50">
          {busy ? "Saving…" : form.id ? "Update Table" : "Add Table"}
        </button>
      </form>

      <div className="space-y-3">
        {listData.map((t) => (
          <div key={t._id} className="surface-card flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <p className="font-serif text-xl">{t.name} <span className="font-mono text-xs text-stone">[{t.tableCode}]</span></p>
              <p className="text-xs text-stone">{t.zone} · Seats up to {t.capacity} · {formatPrice(t.price)} · {t.isActive ? "Active" : "Inactive"}</p>
            </div>
            <div className="flex gap-3 text-xs">
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(() => apiRequest(`/admin/tables/${t._id}`, { method: "PUT", body: { isActive: !t.isActive } }), "Table status updated")}
                className="border border-beige px-2.5 py-1 hover:border-gold"
              >
                {t.isActive ? "Disable" : "Enable"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    id: t._id,
                    tableCode: t.tableCode,
                    name: t.name,
                    tableTypeId: t.tableTypeId,
                    capacity: String(t.capacity),
                    price: String(t.price),
                    zone: t.zone || "Main Dining",
                    description: t.description || "",
                    isActive: t.isActive,
                  })
                }
                className="underline decoration-gold underline-offset-4"
              >
                Edit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Delete table ${t.tableCode}?`)) {
                    void runAction(() => apiRequest(`/admin/tables/${t._id}`, { method: "DELETE" }), "Table deleted");
                  }
                }}
                className="text-red-700 underline decoration-red-300 underline-offset-4"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OffersPanel({ listData, busy, runAction }) {
  const emptyOffer = { id: "", title: "", subtitle: "", description: "", code: "", discountType: "percent", discountValue: "10", minOrderAmount: "0", maxDiscount: "0", badge: "Online Offer", isActive: true };
  const [form, setForm] = useState(emptyOffer);

  async function saveOffer(e) {
    e.preventDefault();
    const payload = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      description: form.description.trim(),
      code: form.code.trim().toUpperCase() || undefined,
      discountType: form.discountType,
      discountValue: Number(form.discountValue || 0),
      minOrderAmount: Number(form.minOrderAmount || 0),
      maxDiscount: Number(form.maxDiscount || 0),
      badge: form.badge.trim(),
      isActive: form.isActive,
    };
    await runAction(async () => {
      const res = await apiRequest(form.id ? `/admin/offers/${form.id}` : "/admin/offers", {
        method: form.id ? "PUT" : "POST",
        body: payload,
      });
      setForm(emptyOffer);
      return res;
    }, "Offer saved");
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr]">
      <form onSubmit={saveOffer} className="surface-card grid gap-4 p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-2xl">{form.id ? "Edit offer" : "Create offer"}</h3>
          {form.id ? <button type="button" onClick={() => setForm(emptyOffer)} className="text-xs underline">Cancel</button> : null}
        </div>
        <Field label="Title">
          <input required value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} className={fieldClass} />
        </Field>
        <Field label="Subtitle">
          <input value={form.subtitle} onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))} className={fieldClass} />
        </Field>
        <Field label="Description">
          <textarea required minLength={10} rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className={fieldClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Promo code">
            <input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} placeholder="LUMIERE10" className={fieldClass} />
          </Field>
          <Field label="Badge">
            <input value={form.badge} onChange={(e) => setForm((p) => ({ ...p, badge: e.target.value }))} className={fieldClass} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Type">
            <select value={form.discountType} onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value }))} className={fieldClass}>
              <option value="percent">Percent (%)</option>
              <option value="flat">Flat (₹)</option>
              <option value="experience">Dine-in Experience</option>
            </select>
          </Field>
          <Field label="Discount value">
            <input type="number" min="0" value={form.discountValue} onChange={(e) => setForm((p) => ({ ...p, discountValue: e.target.value }))} className={fieldClass} />
          </Field>
          <Field label="Min order (₹)">
            <input type="number" min="0" value={form.minOrderAmount} onChange={(e) => setForm((p) => ({ ...p, minOrderAmount: e.target.value }))} className={fieldClass} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} className="accent-[#b58a4b]" />
          Active
        </label>
        <button type="submit" disabled={busy} className="bg-ink px-5 py-3 text-xs tracking-[0.18em] text-ivory uppercase hover:bg-gold hover:text-ink disabled:opacity-50">
          {busy ? "Saving…" : form.id ? "Update Offer" : "Create Offer"}
        </button>
      </form>

      <div className="space-y-3">
        {listData.map((offer) => (
          <div key={offer._id} className="surface-card flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <p className="font-serif text-xl">{offer.title} {offer.code ? <span className="font-mono text-xs text-gold">[{offer.code}]</span> : null}</p>
              <p className="text-xs text-stone">{offer.discountType} · Value: {offer.discountValue} · Min: {formatPrice(offer.minOrderAmount || 0)} · {offer.isActive ? "Active" : "Paused"}</p>
            </div>
            <div className="flex gap-3 text-xs">
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(() => apiRequest(`/admin/offers/${offer._id}`, { method: "PUT", body: { isActive: !offer.isActive } }), "Offer updated")}
                className="border border-beige px-2.5 py-1 hover:border-gold"
              >
                {offer.isActive ? "Pause" : "Activate"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    id: offer._id,
                    title: offer.title,
                    subtitle: offer.subtitle || "",
                    description: offer.description,
                    code: offer.code || "",
                    discountType: offer.discountType,
                    discountValue: String(offer.discountValue || 0),
                    minOrderAmount: String(offer.minOrderAmount || 0),
                    maxDiscount: String(offer.maxDiscount || 0),
                    badge: offer.badge || "",
                    isActive: offer.isActive,
                  })
                }
                className="underline decoration-gold underline-offset-4"
              >
                Edit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Delete offer "${offer.title}"?`)) {
                    void runAction(() => apiRequest(`/admin/offers/${offer._id}`, { method: "DELETE" }), "Offer deleted");
                  }
                }}
                className="text-red-700 underline decoration-red-300 underline-offset-4"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsPanel({ initialSettings, busy, runAction, onSyncPublic }) {
  const [form, setForm] = useState({
    restaurantName: initialSettings?.restaurantName || "LUMIÈRE",
    tagline: initialSettings?.tagline || "FINE DINING",
    phoneDisplay: initialSettings?.phoneDisplay || "",
    email: initialSettings?.email || "",
    addressText: (initialSettings?.addressLines || []).join("\n"),
    hoursNote: initialSettings?.hoursNote || "",
    openingTime: initialSettings?.openingTime || "11:00",
    closingTime: initialSettings?.closingTime || "22:00",
    taxPercent: String(initialSettings?.taxPercent ?? 5),
    deliveryFee: String(initialSettings?.deliveryFee ?? 0),
    freeDeliveryThreshold: String(initialSettings?.freeDeliveryThreshold ?? 1000),
    acceptReservations: initialSettings?.acceptReservations ?? true,
    acceptOnlineOrders: initialSettings?.acceptOnlineOrders ?? true,
    announcement: initialSettings?.announcement || "",
  });

  function submit(e) {
    e.preventDefault();
    void runAction(async () => {
      const res = await apiRequest("/admin/settings", {
        method: "PUT",
        body: {
          restaurantName: form.restaurantName.trim(),
          tagline: form.tagline.trim(),
          phoneDisplay: form.phoneDisplay.trim(),
          email: form.email.trim(),
          addressLines: form.addressText.split("\n").map((l) => l.trim()).filter(Boolean),
          hoursNote: form.hoursNote.trim(),
          openingTime: form.openingTime,
          closingTime: form.closingTime,
          taxPercent: Number(form.taxPercent),
          deliveryFee: Number(form.deliveryFee),
          freeDeliveryThreshold: Number(form.freeDeliveryThreshold),
          acceptReservations: form.acceptReservations,
          acceptOnlineOrders: form.acceptOnlineOrders,
          announcement: form.announcement.trim(),
        },
      });
      if (onSyncPublic) onSyncPublic();
      return res;
    }, "Restaurant settings updated");
  }

  return (
    <form onSubmit={submit} className="surface-card grid gap-5 p-6 md:p-8">
      <p className="text-sm text-muted">Changes update both operational settings (tax, delivery fees, ordering toggles) and public restaurant contact info.</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Restaurant name">
          <input required value={form.restaurantName} onChange={(e) => setForm((p) => ({ ...p, restaurantName: e.target.value }))} className={fieldClass} />
        </Field>
        <Field label="Tagline">
          <input required value={form.tagline} onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))} className={fieldClass} />
        </Field>
        <Field label="Phone number">
          <input required value={form.phoneDisplay} onChange={(e) => setForm((p) => ({ ...p, phoneDisplay: e.target.value }))} className={fieldClass} />
        </Field>
        <Field label="Contact email">
          <input required type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} className={fieldClass} />
        </Field>
      </div>
      <Field label="Address lines (one per line)">
        <textarea rows={2} value={form.addressText} onChange={(e) => setForm((p) => ({ ...p, addressText: e.target.value }))} className={fieldClass} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Opening time">
          <input value={form.openingTime} onChange={(e) => setForm((p) => ({ ...p, openingTime: e.target.value }))} className={fieldClass} />
        </Field>
        <Field label="Closing time">
          <input value={form.closingTime} onChange={(e) => setForm((p) => ({ ...p, closingTime: e.target.value }))} className={fieldClass} />
        </Field>
        <Field label="Hours note">
          <input value={form.hoursNote} onChange={(e) => setForm((p) => ({ ...p, hoursNote: e.target.value }))} className={fieldClass} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Tax (%)">
          <input type="number" min="0" max="30" step="0.5" value={form.taxPercent} onChange={(e) => setForm((p) => ({ ...p, taxPercent: e.target.value }))} className={fieldClass} />
        </Field>
        <Field label="Delivery fee (₹)">
          <input type="number" min="0" value={form.deliveryFee} onChange={(e) => setForm((p) => ({ ...p, deliveryFee: e.target.value }))} className={fieldClass} />
        </Field>
        <Field label="Free delivery over (₹)">
          <input type="number" min="0" value={form.freeDeliveryThreshold} onChange={(e) => setForm((p) => ({ ...p, freeDeliveryThreshold: e.target.value }))} className={fieldClass} />
        </Field>
      </div>
      <Field label="Announcement banner (optional)">
        <input value={form.announcement} onChange={(e) => setForm((p) => ({ ...p, announcement: e.target.value }))} className={fieldClass} />
      </Field>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.acceptReservations} onChange={(e) => setForm((p) => ({ ...p, acceptReservations: e.target.checked }))} className="accent-[#b58a4b]" />
          Accept table reservations
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.acceptOnlineOrders} onChange={(e) => setForm((p) => ({ ...p, acceptOnlineOrders: e.target.checked }))} className="accent-[#b58a4b]" />
          Accept online food orders
        </label>
      </div>
      <button type="submit" disabled={busy} className="justify-self-start bg-ink px-6 py-3 text-xs tracking-[0.18em] text-ivory uppercase hover:bg-gold hover:text-ink disabled:opacity-50">
        {busy ? "Saving…" : "Save Restaurant Settings"}
      </button>
    </form>
  );
}
