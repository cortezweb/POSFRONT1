const profileKey = (rid) => `glorychef_client_${rid || "glorychef"}_profile`;
const ordersKey = (rid) => `glorychef_client_${rid || "glorychef"}_recent_orders`;

export const loadClientProfile = (rid) => {
  try {
    const raw = localStorage.getItem(profileKey(rid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

export const saveClientProfile = (rid, data) => {
  try {
    const current = loadClientProfile(rid) || {};
    const merged = {
      ...current,
      ...data,
      updatedAt: Date.now()
    };
    localStorage.setItem(profileKey(rid), JSON.stringify(merged));
  } catch {
    // Modo incógnito o cuota de almacenamiento llena
  }
};

export const loadRecentOrders = (rid) => {
  try {
    const raw = localStorage.getItem(ordersKey(rid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveRecentOrder = (rid, order) => {
  try {
    const list = loadRecentOrders(rid);
    const entry = {
      id: order.id,
      orderNumber: order.orderNumber,
      total: order.total,
      serviceMode: order.serviceMode,
      tableNumber: order.tableNumber || "",
      createdAt: Date.now(),
      items: (order.items || []).map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        optionsSelected: item.optionsSelected || {},
        comboItems: item.comboItems || [],
        note: item.note || ""
      }))
    };
    const next = [entry, ...list.filter((o) => o.id !== entry.id)].slice(0, 5);
    localStorage.setItem(ordersKey(rid), JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
};

/**
 * Lee ?mesa=X o ?table=X de la URL actual (útil para QR impreso en cada mesa).
 */
export const resolveTableFromUrl = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("mesa") || params.get("table") || "";
    return raw.trim();
  } catch {
    return "";
  }
};
