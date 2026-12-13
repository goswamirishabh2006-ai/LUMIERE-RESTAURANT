import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CartContext } from "./CartContextValue";
import { ToastContext } from "./ToastContextValue";

const CART_STORAGE_KEY = "lumiere_cart";

function readCart() {
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(CART_STORAGE_KEY) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter((item) =>
      item &&
      typeof item.menuItemId === "string" &&
      typeof item.name === "string" &&
      Number.isFinite(item.price) &&
      item.price >= 0 &&
      Number.isInteger(item.quantity) &&
      item.quantity >= 1 &&
      item.quantity <= 20
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);
  const itemsRef = useRef(items);
  const { push } = useContext(ToastContext);

  const updateItems = useCallback((nextItems) => {
    itemsRef.current = nextItems;
    setItems(nextItems);
  }, []);

  useEffect(() => {
    try {
      if (items.length) window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      else window.sessionStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Cart persistence is optional when browser storage is unavailable.
    }
  }, [items]);

  const addItem = useCallback((item, quantity = 1) => {
    const menuItemId = item?._id || item?.id;
    if (!menuItemId) return;
    const currentItems = itemsRef.current;
    const existing = currentItems.find((entry) => entry.menuItemId === menuItemId);
    if (existing?.quantity >= 20) {
      push({ title: "Quantity limit reached", message: "You can order up to 20 of each dish." });
      return;
    }
    if (existing) {
      const nextQuantity = Math.min(20, existing.quantity + quantity);
      updateItems(
        currentItems.map((entry) =>
          entry.menuItemId === menuItemId
            ? { ...entry, quantity: nextQuantity }
            : entry
        )
      );
      push({ title: "Added to Order", message: `${item.name} quantity updated to ${nextQuantity}.` });
      return;
    }
    updateItems([
      ...currentItems,
      {
        menuItemId,
        name: item.name,
        price: item.price,
        image: item.image,
        quantity,
      },
    ]);
    push({ title: "Added to Order", message: `${item.name} added to your order.` });
  }, [push, updateItems]);

  const setQuantity = useCallback((menuItemId, quantity) => {
    const currentItems = itemsRef.current;
    updateItems(
      quantity < 1
        ? currentItems.filter((entry) => entry.menuItemId !== menuItemId)
        : currentItems.map((entry) => (entry.menuItemId === menuItemId ? { ...entry, quantity: Math.min(20, quantity) } : entry))
    );
  }, [updateItems]);

  const clearCart = useCallback(() => updateItems([]), [updateItems]);

  const value = useMemo(
    () => ({ items, addItem, setQuantity, clearCart }),
    [items, addItem, setQuantity, clearCart]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
