import { CheckCircle2, ChefHat, Clock, PackageCheck, RefreshCw, Utensils, XCircle } from "lucide-react";

const STEPS = [
  { key: "Pending", label: "Order Received", icon: Clock },
  { key: "Confirmed", label: "Confirmed", icon: CheckCircle2 },
  { key: "Preparing", label: "In Kitchen", icon: ChefHat },
  { key: "Ready", label: "Ready", icon: Utensils },
  { key: "Completed", label: "Completed", icon: PackageCheck },
];

export default function OrderTracker({ order, onRefresh, refreshing = false }) {
  if (!order) return null;

  const isCancelled = order.orderStatus === "Cancelled";
  const currentIndex = STEPS.findIndex((step) => step.key === order.orderStatus);

  return (
    <div className="mt-4 rounded-lg border border-beige bg-cream/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.68rem] font-semibold tracking-[0.18em] text-gold uppercase">
          Live Order Status · {order.orderStatus}
        </p>
        {onRefresh ? (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-xs text-ink underline decoration-gold underline-offset-4 hover:text-gold disabled:opacity-50"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing…" : "Refresh status"}
          </button>
        ) : null}
      </div>

      {isCancelled ? (
        <div className="mt-3 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
          <XCircle size={16} className="shrink-0" />
          <span>This order has been cancelled.</span>
        </div>
      ) : (
        <ol className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const completed = currentIndex >= index;
            const active = currentIndex === index;
            return (
              <li
                key={step.key}
                className={`flex flex-col items-center rounded-md border px-2 py-3 text-center transition ${
                  active
                    ? "border-gold bg-ivory shadow-sm"
                    : completed
                      ? "border-emerald-200 bg-emerald-50/70"
                      : "border-beige/70 bg-ivory/50 opacity-55"
                }`}
              >
                <Icon
                  size={18}
                  className={active ? "text-gold" : completed ? "text-emerald-700" : "text-stone"}
                />
                <span className="mt-1.5 text-[0.68rem] font-medium tracking-wide text-ink">
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
