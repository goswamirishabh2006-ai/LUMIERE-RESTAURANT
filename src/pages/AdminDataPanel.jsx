import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../utils/api";
import { formatPrice } from "../utils/format";
import { CategoriesPanel, OffersPanel, SettingsPanel, TablesPanel } from "./AdminOperationsPanels";

const panels = {
  overview: { title: "Overview", path: "/admin/dashboard", key: "dashboard" },
  categories: { title: "Categories", path: "/admin/categories", key: "categories" },
  tables: { title: "Restaurant Tables", path: "/admin/tables", key: "tables" },
  orders: { title: "Orders", path: "/admin/orders?limit=100", key: "orders" },
  reservations: { title: "Reservations", path: "/reservations?limit=100", key: "reservations" },
  offers: { title: "Offers & Promo Codes", path: "/admin/offers", key: "offers" },
  messages: { title: "Contact messages", path: "/contact?limit=100", key: "messages" },
  reviews: { title: "Reviews", path: "/admin/reviews?limit=100", key: "reviews" },
  payments: { title: "Payments", path: "/admin/payments?limit=100", key: "payments" },
  users: { title: "Customers", path: "/admin/users?limit=100", key: "users" },
  newsletter: { title: "Newsletter", path: "/admin/newsletter", key: "subscribers" },
  settings: { title: "Restaurant Settings", path: "/admin/settings", key: "settings" },
  content: { title: "Site content", path: "/admin/site-content", key: "content" },
};

const orderStatuses = ["Pending", "Confirmed", "Preparing", "Ready", "Completed", "Cancelled"];
const reservationStatuses = ["Pending", "Confirmed", "Rejected", "Cancelled", "Completed"];
const contactStatuses = ["New", "Read", "Archived"];

function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function StatusSelect({ value, options, onChange, label }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="border border-beige bg-white px-2 py-2 text-xs">
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  );
}

function ActionButton({ children, onClick, variant = "dark", disabled = false }) {
  const style = variant === "danger"
    ? "border-red-300 text-red-700 hover:bg-red-50"
    : variant === "success"
      ? "border-emerald-400 text-emerald-800 hover:bg-emerald-50"
      : "border-ink text-ink hover:bg-ink hover:text-ivory";
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`border px-3 py-2 text-xs transition disabled:cursor-wait disabled:opacity-50 ${style}`}>
      {children}
    </button>
  );
}

function SummaryCards({ dashboard }) {
  const cards = [
    ["Total orders", dashboard.totalOrders],
    ["Verified revenue", formatPrice(dashboard.verifiedRevenue || 0)],
    ["Total reservations", dashboard.totalReservations],
    ["Pending reservations", dashboard.pendingReservations],
    ["Confirmed reservations", dashboard.confirmedReservations],
    ["Customers", dashboard.totalUsers],
    ["Menu items", dashboard.totalMenuItems],
    ["Active tables", dashboard.totalTables],
    ["Contact messages", dashboard.contactMessages],
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map(([label, value]) => (
        <article key={label} className="surface-card p-5">
          <p className="text-xs tracking-[0.16em] text-stone uppercase">{label}</p>
          <p className="mt-3 font-serif text-3xl">{value ?? 0}</p>
        </article>
      ))}
    </div>
  );
}

function RecordsTable({ children, headers }) {
  return (
    <div className="surface-card overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <thead className="bg-cream text-xs tracking-wide text-stone uppercase">
          <tr>{headers.map((header) => <th key={header} className="px-4 py-3 font-medium">{header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-beige">{children}</tbody>
      </table>
    </div>
  );
}

function EmptyRow({ columns, message }) {
  return <tr><td colSpan={columns} className="px-4 py-8 text-center text-sm text-muted">{message}</td></tr>;
}

function contentEditorValue(content) {
  return JSON.stringify({
    restaurant: content.restaurant,
    galleryImages: content.galleryImages,
    testimonials: content.testimonials,
    categories: content.categories,
    photographyNote: content.photographyNote,
  }, null, 2);
}

export default function AdminDataPanel({ section, onSyncPublic }) {
  const config = panels[section];
  const [data, setData] = useState(null);
  const [contentText, setContentText] = useState("");
  const [edits, setEdits] = useState({});
  const [userSearch, setUserSearch] = useState("");
  const [editingUser, setEditingUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fetchPanelData = useCallback(async () => {
    const response = await apiRequest(config.path);
    return response.data[config.key] ?? response.data;
  }, [config.key, config.path]);

  const load = useCallback(async () => {
    try {
      const result = await fetchPanelData();
      setData(result);
      setError("");
      if (section === "content") {
        setContentText(contentEditorValue(result));
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [fetchPanelData, section]);

  useEffect(() => {
    let active = true;
    fetchPanelData()
      .then((result) => {
        if (!active) return;
        setData(result);
        if (section === "content") setContentText(contentEditorValue(result));
        setError("");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchPanelData, section]);

  async function runAction(action, successMessage) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await action();
      setNotice(response?.message || successMessage);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function setEdit(id, field, value) {
    setEdits((current) => ({ ...current, [id]: { ...current[id], [field]: value } }));
  }

  const listData = Array.isArray(data) ? data : [];

  if (loading) return <p className="border border-beige bg-ivory p-6 text-sm text-muted" role="status">Loading {config.title.toLowerCase()}…</p>;

  const filteredUsers = section === "users" && userSearch.trim()
    ? listData.filter((u) => {
        const needle = userSearch.trim().toLowerCase();
        return u.name.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle) || u.phone.toLowerCase().includes(needle);
      })
    : listData;

  return (
    <section className="space-y-5" aria-labelledby={`admin-${section}-heading`}>
      <div className="flex items-center justify-between gap-4">
        <h2 id={`admin-${section}-heading`} className="font-serif text-3xl">{config.title}</h2>
        <button type="button" onClick={() => { setLoading(true); void load(); }} className="text-xs text-ink underline decoration-gold underline-offset-4">Refresh</button>
      </div>
      {error ? <p className="border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p> : null}
      {notice ? <p className="border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900" role="status">{notice}</p> : null}

      {section === "overview" ? (
        <div className="space-y-6">
          <SummaryCards dashboard={data || {}} />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="surface-card p-5">
              <h3 className="font-serif text-2xl">Orders by status</h3>
              <ul className="mt-4 divide-y divide-beige">
                {(data?.ordersByStatus || []).map((row) => (
                  <li key={row._id} className="flex justify-between py-2.5 text-sm">
                    <span>{row._id}</span>
                    <strong>{row.count}</strong>
                  </li>
                ))}
                {!data?.ordersByStatus?.length ? <li className="py-3 text-sm text-muted">No orders yet.</li> : null}
              </ul>
            </div>
            <div className="surface-card p-5">
              <h3 className="font-serif text-2xl">Recent payments</h3>
              <ul className="mt-4 divide-y divide-beige">
                {(data?.recentPayments || []).map((payment) => (
                  <li key={payment._id} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
                    <span>{payment.paymentMethod || payment.paymentMode} · {payment.status}</span>
                    <span>{formatPrice(payment.amount)} · {dateLabel(payment.createdAt)}</span>
                  </li>
                ))}
                {!data?.recentPayments?.length ? <li className="py-3 text-sm text-muted">No payments yet.</li> : null}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {section === "categories" ? <CategoriesPanel listData={listData} busy={busy} runAction={runAction} onSyncPublic={onSyncPublic} /> : null}
      {section === "tables" ? <TablesPanel listData={listData} busy={busy} runAction={runAction} /> : null}
      {section === "offers" ? <OffersPanel listData={listData} busy={busy} runAction={runAction} /> : null}
      {section === "settings" ? <SettingsPanel initialSettings={data} busy={busy} runAction={runAction} onSyncPublic={onSyncPublic} /> : null}

      {section === "orders" ? (
        <RecordsTable headers={["Order", "Customer", "Items", "Total / payment", "Order status", "Actions"]}>
          {listData.length ? listData.map((order) => {
            const orderEdit = edits[order._id] || {};
            return (
              <tr key={order._id}>
                <td className="px-4 py-4"><strong>{order.orderNumber}</strong><p className="mt-1 text-xs text-stone">{dateLabel(order.createdAt)}</p><p className="mt-1 text-xs text-stone">{order.orderType}</p></td>
                <td className="px-4 py-4">{order.customerName}<p className="mt-1 text-xs text-stone">{order.phone}</p>{order.deliveryAddress ? <p className="mt-1 text-xs text-muted">{order.deliveryAddress}</p> : null}</td>
                <td className="px-4 py-4">{(order.items || []).map((item) => `${item.quantity}× ${item.name}`).join(", ")}</td>
                <td className="px-4 py-4">{formatPrice(order.totalAmount)}<p className="mt-1 text-xs text-stone">{order.paymentStatus} · {order.paymentMethod}</p></td>
                <td className="px-4 py-4"><StatusSelect label={`Order ${order.orderNumber} status`} value={orderEdit.orderStatus || order.orderStatus} options={orderStatuses} onChange={(value) => setEdit(order._id, "orderStatus", value)} /></td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap gap-2">
                    <ActionButton disabled={busy} onClick={() => void runAction(
                      () => apiRequest(`/admin/orders/${order._id}/status`, { method: "PUT", body: { orderStatus: orderEdit.orderStatus || order.orderStatus } }),
                      "Order status updated"
                    )}>Save status</ActionButton>
                    {order.paymentMethod !== "Online" && order.paymentStatus !== "Refunded" ? (
                      <>
                        <StatusSelect label={`Order ${order.orderNumber} payment status`} value={orderEdit.paymentStatus || order.paymentStatus} options={["Pending", "Paid", "Failed"]} onChange={(value) => setEdit(order._id, "paymentStatus", value)} />
                        <ActionButton disabled={busy} onClick={() => void runAction(
                          () => apiRequest(`/admin/orders/${order._id}/payment-status`, { method: "PUT", body: { paymentStatus: orderEdit.paymentStatus || order.paymentStatus } }),
                          "Counter payment updated"
                        )}>Save payment</ActionButton>
                      </>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          }) : <EmptyRow columns={6} message="No orders saved yet." />}
        </RecordsTable>
      ) : null}

      {section === "reservations" ? (
        <RecordsTable headers={["Booking ID / Guest", "Date / time", "Party & table", "Payment", "Status", "Actions"]}>
          {data?.length ? data.map((reservation) => {
            const value = edits[reservation._id]?.status || reservation.status;
            return (
              <tr key={reservation._id}>
                <td className="px-4 py-4">
                  <p className="font-mono text-xs font-semibold text-ink">{reservation.referenceId}</p>
                  <p className="mt-0.5 font-medium">{reservation.customerName}</p>
                  <p className="mt-1 text-xs text-stone">{reservation.email} · {reservation.phone}</p>
                  {reservation.specialRequests ? <p className="mt-1 text-xs text-muted">Note: {reservation.specialRequests}</p> : null}
                </td>
                <td className="px-4 py-4">{new Date(reservation.reservationDate).toLocaleDateString("en-IN")}<p className="mt-1 text-xs text-stone">{reservation.reservationTime}</p></td>
                <td className="px-4 py-4">{reservation.numberOfGuests} guests · {reservation.tableTypeName}{reservation.tableCode ? ` (${reservation.tableCode})` : ""}</td>
                <td className="px-4 py-4">{reservation.paymentStatus} · {formatPrice(reservation.paymentAmount)}<p className="mt-1 text-xs text-stone">{reservation.paymentMethod}</p></td>
                <td className="px-4 py-4"><StatusSelect label={`${reservation.customerName} reservation status`} value={value} options={reservationStatuses} onChange={(status) => setEdit(reservation._id, "status", status)} /></td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap gap-2">
                    <ActionButton disabled={busy} onClick={() => void runAction(
                      () => apiRequest(`/reservations/${reservation._id}/status`, { method: "PUT", body: { status: value } }),
                      "Reservation status updated"
                    )}>Save</ActionButton>
                    {reservation.status === "Pending" && reservation.paymentStatus === "Paid" ? (
                      <ActionButton variant="success" disabled={busy} onClick={() => void runAction(
                        () => apiRequest(`/reservations/${reservation._id}/status`, { method: "PUT", body: { status: "Confirmed" } }),
                        "Reservation confirmed"
                      )}>Confirm</ActionButton>
                    ) : null}
                    {["Pending", "Confirmed"].includes(reservation.status) ? (
                      <ActionButton variant="danger" disabled={busy} onClick={() => void runAction(
                        () => apiRequest(`/reservations/${reservation._id}/status`, { method: "PUT", body: { status: "Rejected", statusReason: "Declined by restaurant" } }),
                        "Reservation rejected"
                      )}>Reject</ActionButton>
                    ) : null}
                    <ActionButton variant="danger" disabled={busy} onClick={() => {
                      if (window.confirm("Delete this reservation permanently?")) {
                        void runAction(() => apiRequest(`/reservations/${reservation._id}`, { method: "DELETE" }), "Reservation deleted");
                      }
                    }}>Delete</ActionButton>
                  </div>
                </td>
              </tr>
            );
          }) : <EmptyRow columns={6} message="No reservations saved yet." />}
        </RecordsTable>
      ) : null}

      {section === "messages" ? (
        <RecordsTable headers={["Sender", "Subject / message", "Received", "Status", "Actions"]}>
          {data?.length ? data.map((message) => {
            const value = edits[message._id]?.status || message.status;
            return (
              <tr key={message._id}>
                <td className="px-4 py-4">{message.name}<p className="mt-1 text-xs text-stone">{message.email}</p></td>
                <td className="max-w-md px-4 py-4"><strong>{message.subject}</strong><p className="mt-1 whitespace-pre-wrap text-xs text-stone">{message.message}</p></td>
                <td className="px-4 py-4">{dateLabel(message.createdAt)}</td>
                <td className="px-4 py-4"><StatusSelect label={`${message.subject} status`} value={value} options={contactStatuses} onChange={(status) => setEdit(message._id, "status", status)} /></td>
                <td className="px-4 py-4"><div className="flex gap-2">
                  <ActionButton disabled={busy} onClick={() => void runAction(
                    () => apiRequest(`/contact/${message._id}/status`, { method: "PUT", body: { status: value } }),
                    "Message status updated"
                  )}>Save</ActionButton>
                  <ActionButton variant="danger" disabled={busy} onClick={() => {
                    if (window.confirm("Delete this message permanently?")) {
                      void runAction(() => apiRequest(`/contact/${message._id}`, { method: "DELETE" }), "Message deleted");
                    }
                  }}>Delete</ActionButton>
                </div></td>
              </tr>
            );
          }) : <EmptyRow columns={5} message="No contact messages saved yet." />}
        </RecordsTable>
      ) : null}

      {section === "reviews" ? (
        <RecordsTable headers={["Guest", "Review", "Date", "Visibility", "Actions"]}>
          {data?.length ? data.map((review) => (
            <tr key={review._id}>
              <td className="px-4 py-4">{review.customerName}<p className="mt-1 text-xs text-gold">{"★".repeat(review.rating)}</p></td>
              <td className="max-w-lg px-4 py-4 whitespace-pre-wrap">{review.review}</td>
              <td className="px-4 py-4">{dateLabel(review.createdAt)}</td>
              <td className="px-4 py-4">{review.isApproved ? "Approved" : "Hidden / Pending"}</td>
              <td className="px-4 py-4"><div className="flex gap-2">
                <ActionButton disabled={busy} onClick={() => void runAction(
                  () => apiRequest(`/admin/reviews/${review._id}/status`, { method: "PUT", body: { isApproved: !review.isApproved } }),
                  review.isApproved ? "Review hidden" : "Review approved"
                )}>{review.isApproved ? "Hide" : "Approve"}</ActionButton>
                <ActionButton variant="danger" disabled={busy} onClick={() => {
                  if (window.confirm("Delete this review permanently?")) {
                    void runAction(() => apiRequest(`/admin/reviews/${review._id}`, { method: "DELETE" }), "Review deleted");
                  }
                }}>Delete</ActionButton>
              </div></td>
            </tr>
          )) : <EmptyRow columns={5} message="No reviews submitted yet." />}
        </RecordsTable>
      ) : null}

      {section === "payments" ? (
        <RecordsTable headers={["Date", "Mode / method", "Amount", "Status", "Order / booking", "Actions"]}>
          {data?.length ? data.map((payment) => (
            <tr key={payment._id}>
              <td className="px-4 py-4">{dateLabel(payment.createdAt)}</td>
              <td className="px-4 py-4">{payment.paymentMode}<p className="mt-1 text-xs text-stone">{payment.paymentMethod || "—"}</p></td>
              <td className="px-4 py-4">{formatPrice(payment.amount)}<p className="mt-1 text-xs text-stone">Refunded: {formatPrice(payment.refundedAmount || 0)}</p></td>
              <td className="px-4 py-4">{payment.status}<p className="mt-1 text-xs text-stone">{payment.refundStatus}</p></td>
              <td className="px-4 py-4">
                {payment.reservation ? "Booking" : "Order"} · {String(payment.order || payment.reservation || "").slice(-8)}
                {payment.stripePaymentIntentId ? <p className="mt-1 font-mono text-[0.65rem] text-stone">{payment.stripePaymentIntentId}</p> : null}
              </td>
              <td className="px-4 py-4">
                {payment.paymentMode === "stripe" && payment.status === "Paid" && payment.refundStatus !== "Pending" ? (
                  <ActionButton variant="danger" disabled={busy} onClick={() => {
                    if (window.confirm(`Refund the remaining balance of ${formatPrice(payment.amount - (payment.refundedAmount || 0))}?`)) {
                      void runAction(() => apiRequest(`/admin/payments/${payment._id}/refund`, { method: "POST" }), "Refund request submitted");
                    }
                  }}>Refund balance</ActionButton>
                ) : <span className="text-xs text-stone">No provider action</span>}
              </td>
            </tr>
          )) : <EmptyRow columns={6} message="No payments saved yet." />}
        </RecordsTable>
      ) : null}

      {section === "users" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search customers by name, email, or phone…"
              className="w-full max-w-sm border border-beige bg-white px-4 py-2.5 text-sm"
            />
          </div>
          {editingUser ? (
            <form
              className="surface-card grid gap-4 p-5 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  const res = await apiRequest(`/admin/users/${editingUser._id}`, {
                    method: "PUT",
                    body: {
                      name: editingUser.name,
                      phone: editingUser.phone,
                      notes: editingUser.notes || "",
                      isActive: editingUser.isActive !== false,
                    },
                  });
                  setEditingUser(null);
                  return res;
                }, "Customer record updated");
              }}
            >
              <input value={editingUser.name} onChange={(e) => setEditingUser((p) => ({ ...p, name: e.target.value }))} className="border border-beige bg-white px-3 py-2 text-sm" placeholder="Full name" required />
              <input value={editingUser.phone} onChange={(e) => setEditingUser((p) => ({ ...p, phone: e.target.value }))} className="border border-beige bg-white px-3 py-2 text-sm" placeholder="Phone" required />
              <input value={editingUser.notes || ""} onChange={(e) => setEditingUser((p) => ({ ...p, notes: e.target.value }))} className="border border-beige bg-white px-3 py-2 text-sm sm:col-span-2" placeholder="Guest notes / VIP preferences" />
              <div className="flex items-center gap-3 sm:col-span-2">
                <button type="submit" disabled={busy} className="bg-ink px-4 py-2 text-xs text-ivory uppercase hover:bg-gold hover:text-ink disabled:opacity-50">Save Customer</button>
                <button type="button" onClick={() => setEditingUser(null)} className="text-xs underline">Cancel</button>
              </div>
            </form>
          ) : null}
          <RecordsTable headers={["Customer", "Contact", "Activity", "Status", "Actions"]}>
            {filteredUsers.length ? filteredUsers.map((user) => (
              <tr key={user._id}>
                <td className="px-4 py-4"><strong>{user.name}</strong><p className="mt-1 text-xs text-stone">Joined {dateLabel(user.createdAt)}</p>{user.notes ? <p className="mt-1 text-xs text-gold">{user.notes}</p> : null}</td>
                <td className="px-4 py-4">{user.email}<p className="mt-1 text-xs text-stone">{user.phone}</p></td>
                <td className="px-4 py-4 text-xs">{user.orderCount || 0} orders ({formatPrice(user.totalSpent || 0)})<p className="mt-1 text-stone">{user.reservationCount || 0} reservations</p></td>
                <td className="px-4 py-4">{user.isActive !== false ? "Active" : "Suspended"}</td>
                <td className="px-4 py-4">
                  <div className="flex gap-2">
                    <ActionButton disabled={busy} onClick={() => setEditingUser(user)}>Edit</ActionButton>
                    <ActionButton
                      variant={user.isActive !== false ? "danger" : "success"}
                      disabled={busy}
                      onClick={() => void runAction(
                        () => apiRequest(`/admin/users/${user._id}`, { method: "PUT", body: { isActive: user.isActive === false } }),
                        user.isActive !== false ? "Customer suspended" : "Customer activated"
                      )}
                    >
                      {user.isActive !== false ? "Suspend" : "Activate"}
                    </ActionButton>
                  </div>
                </td>
              </tr>
            )) : <EmptyRow columns={5} message="No customer accounts match." />}
          </RecordsTable>
        </div>
      ) : null}

      {section === "newsletter" ? (
        <RecordsTable headers={["Email", "Status", "Subscribed"]}>
          {data?.length ? data.map((subscriber) => (
            <tr key={subscriber._id}>
              <td className="px-4 py-4">{subscriber.email}</td>
              <td className="px-4 py-4">{subscriber.isActive ? "Active" : "Unsubscribed"}</td>
              <td className="px-4 py-4">{dateLabel(subscriber.subscribedAt)}</td>
            </tr>
          )) : <EmptyRow columns={3} message="No newsletter subscriptions yet." />}
        </RecordsTable>
      ) : null}

      {section === "content" ? (
        <form className="surface-card grid gap-4 p-5 md:p-7" onSubmit={(event) => {
          event.preventDefault();
          let content;
          try {
            content = JSON.parse(contentText);
          } catch {
            setError("Content must be valid JSON. Check commas, quotes, and brackets.");
            return;
          }
          void runAction(
            async () => {
              const res = await apiRequest("/admin/site-content", { method: "PUT", body: content });
              if (onSyncPublic) onSyncPublic();
              return res;
            },
            "Site content saved"
          );
        }}>
          <p className="text-sm leading-relaxed text-muted">
            Edit the complete database-backed content object. Gallery images must use HTTPS URLs or local `/images/` paths. Every menu category is required.
          </p>
          <textarea aria-label="Site content JSON" rows={28} value={contentText} onChange={(event) => setContentText(event.target.value)} spellCheck="false" className="w-full border border-beige bg-white p-4 font-mono text-xs leading-relaxed text-ink" />
          <button type="submit" disabled={busy} className="justify-self-start bg-ink px-6 py-3 text-xs tracking-[0.16em] text-ivory uppercase hover:bg-gold hover:text-ink disabled:opacity-60">
            {busy ? "Saving…" : "Save site content"}
          </button>
        </form>
      ) : null}
    </section>
  );
}
