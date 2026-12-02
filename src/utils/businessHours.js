export const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export const DAYS_CONFIG = [
  { key: "mon", label: "Lunes", short: "Lun" },
  { key: "tue", label: "Martes", short: "Mar" },
  { key: "wed", label: "Miércoles", short: "Mié" },
  { key: "thu", label: "Jueves", short: "Jue" },
  { key: "fri", label: "Viernes", short: "Vie" },
  { key: "sat", label: "Sábado", short: "Sáb" },
  { key: "sun", label: "Domingo", short: "Dom" }
];

export const DEFAULT_SCHEDULE = {
  enabled: false,
  blockOrdersWhenClosed: false,
  days: {
    mon: { enabled: true, open: "11:00", close: "22:30" },
    tue: { enabled: true, open: "11:00", close: "22:30" },
    wed: { enabled: true, open: "11:00", close: "22:30" },
    thu: { enabled: true, open: "11:00", close: "22:30" },
    fri: { enabled: true, open: "11:00", close: "23:00" },
    sat: { enabled: true, open: "11:00", close: "23:00" },
    sun: { enabled: true, open: "11:00", close: "21:30" }
  }
};

export const normalizeSchedule = (raw) => {
  const days = {};
  for (const { key } of DAYS_CONFIG) {
    const src = raw?.days?.[key] || DEFAULT_SCHEDULE.days[key];
    days[key] = {
      enabled: src?.enabled !== false,
      open: src?.open || DEFAULT_SCHEDULE.days[key].open,
      close: src?.close || DEFAULT_SCHEDULE.days[key].close
    };
  }
  return {
    enabled: Boolean(raw?.enabled),
    blockOrdersWhenClosed: Boolean(raw?.blockOrdersWhenClosed),
    days
  };
};

const parseTimeToMinutes = (hhmm) => {
  if (!hhmm || typeof hhmm !== "string") return null;
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
};

/**
 * Evalúa si el restaurante está abierto en el momento `now` según mantenimiento y horarios.
 */
export const getBusinessOpenStatus = (businessConfig, now = new Date()) => {
  const maint = (businessConfig?.maintenanceMessage || "").trim();
  if (maint) {
    return {
      isOpen: false,
      canOrder: false,
      reason: "maintenance",
      badgeText: "Cerrado temporalmente",
      detailText: maint
    };
  }

  const schedule = businessConfig?.schedule;
  if (!schedule?.enabled) {
    return {
      isOpen: true,
      canOrder: true,
      reason: "always_open",
      badgeText: "Abierto ahora",
      detailText: ""
    };
  }

  const norm = normalizeSchedule(schedule);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayIdx = now.getDay(); // 0=Dom..6=Sab
  const todayKey = DAY_KEYS[todayIdx];
  const prevIdx = (todayIdx + 6) % 7;
  const prevKey = DAY_KEYS[prevIdx];

  // 1. Revisar si el turno de ayer cruzó medianoche (ej. 18:00 - 02:00)
  const prevDay = norm.days[prevKey];
  if (prevDay?.enabled) {
    const prevOpen = parseTimeToMinutes(prevDay.open);
    const prevClose = parseTimeToMinutes(prevDay.close);
    if (prevOpen !== null && prevClose !== null && prevClose < prevOpen && nowMinutes < prevClose) {
      return {
        isOpen: true,
        canOrder: true,
        reason: "open",
        badgeText: "Abierto ahora",
        detailText: `Cierra a las ${prevDay.close}`
      };
    }
  }

  // 2. Revisar horario de hoy
  const today = norm.days[todayKey];
  if (today?.enabled) {
    const openMin = parseTimeToMinutes(today.open);
    const closeMin = parseTimeToMinutes(today.close);
    if (openMin !== null && closeMin !== null) {
      const overnight = closeMin < openMin;
      const isOpenToday = overnight
        ? nowMinutes >= openMin
        : nowMinutes >= openMin && nowMinutes < closeMin;

      if (isOpenToday) {
        return {
          isOpen: true,
          canOrder: true,
          reason: "open",
          badgeText: "Abierto ahora",
          detailText: `Hasta las ${today.close}`
        };
      }

      if (nowMinutes < openMin) {
        return {
          isOpen: false,
          canOrder: !norm.blockOrdersWhenClosed,
          reason: "closed_schedule",
          badgeText: `Abre hoy a las ${today.open}`,
          detailText: norm.blockOrdersWhenClosed
            ? `Estamos cerrados. Volvemos hoy a las ${today.open}.`
            : `Estamos fuera de horario (abrimos hoy a las ${today.open}). Puedes dejar tu pedido agendado.`
        };
      }
    }
  }

  // 3. Buscar el próximo día abierto (1 a 7 días hacia adelante)
  for (let offset = 1; offset <= 7; offset++) {
    const nextIdx = (todayIdx + offset) % 7;
    const nextKey = DAY_KEYS[nextIdx];
    const nextDay = norm.days[nextKey];
    if (nextDay?.enabled && nextDay.open) {
      const dayMeta = DAYS_CONFIG.find((d) => d.key === nextKey);
      const when = offset === 1 ? "mañana" : `el ${dayMeta?.label?.toLowerCase() || nextKey}`;
      return {
        isOpen: false,
        canOrder: !norm.blockOrdersWhenClosed,
        reason: "closed_schedule",
        badgeText: `Abre ${when} ${nextDay.open}`,
        detailText: norm.blockOrdersWhenClosed
          ? `Estamos cerrados. Abrimos ${when} a las ${nextDay.open}.`
          : `Estamos fuera de horario (abrimos ${when} a las ${nextDay.open}).`
      };
    }
  }

  return {
    isOpen: false,
    canOrder: !norm.blockOrdersWhenClosed,
    reason: "closed_schedule",
    badgeText: "Cerrado",
    detailText: "El local se encuentra cerrado en este momento."
  };
};
