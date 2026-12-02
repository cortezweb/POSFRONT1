import { useMemo } from "react";
import { formatCurrency } from "../utils/formatters";
import { SafeImage } from "./SafeImage";
import { Sparkles, Plus, Download, RotateCcw, Truck, QrCode, Clock } from "lucide-react";

const COMPLEMENT_KEYWORDS = ["bebida", "refresco", "jugo", "gaseosa", "cerveza", "agua", "postre", "entrada", "sopa", "extra", "salsa", "guarnic"];

/**
 * Sugerencias de venta cruzada (upselling) dentro del carrito.
 */
export const UpsellSection = ({ products = [], cart = [], currency, onQuickAdd }) => {
  const suggestions = useMemo(() => {
    const inCartIds = new Set(cart.map((item) => item.id));
    const available = products.filter(
      (p) => !inCartIds.has(p.id) && (p.stock === undefined || p.stock > 0)
    );
    if (available.length === 0) return [];

    const score = (p) => {
      const cat = (p.category || "").toLowerCase();
      const name = (p.name || "").toLowerCase();
      const isComplement = COMPLEMENT_KEYWORDS.some((kw) => cat.includes(kw) || name.includes(kw));
      // Priorizar complementos y productos de ticket bajo
      return (isComplement ? 100 : 0) - Math.min(Number(p.price || 0), 80);
    };

    return [...available].sort((a, b) => score(b) - score(a)).slice(0, 3);
  }, [products, cart]);

  if (suggestions.length === 0) return null;

  return (
    <div className="pt-4 border-t border-gray-200 space-y-2.5">
      <div className="flex items-center gap-1.5">
        <Sparkles size={13} className="text-pizza-red" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
          ¿Te falta algo más? Complementa tu pedido
        </span>
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-none">
        {suggestions.map((prod) => {
          const finalPrice = prod.discount > 0 ? prod.price * (1 - prod.discount / 100) : prod.price;
          return (
            <div
              key={prod.id}
              className="w-40 shrink-0 bg-gray-50 border border-gray-200 rounded-2xl p-2.5 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-white border border-gray-200">
                  <SafeImage src={prod.imageUrl} alt={prod.name} className="w-full h-full object-cover" iconSize={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-pizza-dark truncate leading-tight">{prod.name}</p>
                  <p className="text-[10px] font-extrabold text-pizza-gold mt-0.5">
                    {formatCurrency(finalPrice, currency)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onQuickAdd(prod)}
                className="w-full flex items-center justify-center gap-1 bg-white hover:bg-pizza-red text-pizza-red hover:text-white border border-pizza-red/25 rounded-xl py-1.5 text-[10px] font-bold transition-all cursor-pointer"
              >
                <Plus size={11} /> Agregar
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Panel mejorado de Pago QR (Simple / BNB) con monto exacto y botón de descarga para celular.
 */
export const QrPaymentCard = ({ qrUrl, amount, currency, restaurantName = "Restaurante" }) => {
  const handleDownloadQr = async () => {
    if (!qrUrl) return;
    try {
      const resp = await fetch(qrUrl);
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `QR-Pago-${restaurantName.replace(/\s+/g, "_")}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      window.open(qrUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="mt-3 flex flex-col items-center justify-center p-4 bg-white border border-gray-200 rounded-2xl gap-2.5 text-center shadow-xs">
      <div className="flex items-center gap-1.5 text-[10px] text-pizza-dark font-extrabold uppercase tracking-wider">
        <QrCode size={13} className="text-pizza-red" />
        Pago QR (Simple / BNB)
      </div>

      <div className="bg-pizza-gold/10 border border-pizza-gold/25 rounded-xl px-3 py-1.5 text-xs font-extrabold text-pizza-dark">
        Monto a transferir: <span className="text-pizza-red">{formatCurrency(amount, currency)}</span>
      </div>

      {qrUrl ? (
        <>
          <div className="w-44 h-44 bg-white rounded-2xl p-2 flex items-center justify-center shadow-md border border-gray-200">
            <img src={qrUrl} alt="QR de Pago" className="w-full h-full object-contain" />
          </div>
          <button
            type="button"
            onClick={handleDownloadQr}
            className="inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-pizza-dark text-[11px] font-bold px-3.5 py-2 rounded-xl border border-gray-200 transition-colors cursor-pointer"
          >
            <Download size={13} className="text-pizza-red" />
            Guardar imagen QR
          </button>
          <p className="text-[10px] text-gray-500 leading-relaxed max-w-xs">
            Escanea desde tu app bancaria o guarda el QR en tu galería y envíanos el comprobante por WhatsApp al confirmar.
          </p>
        </>
      ) : (
        <p className="text-[11px] text-gray-500 leading-relaxed max-w-xs py-1">
          Al confirmar tu pedido, el restaurante te enviará el código QR por WhatsApp para completar el pago.
        </p>
      )}
    </div>
  );
};

/**
 * Historial local de pedidos recientes del cliente con seguimiento rápido y "Repetir pedido" en 1 clic.
 */
export const RecentOrdersList = ({ orders = [], currency, onTrack, onRepeat }) => {
  if (!orders || orders.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <h4 className="text-[10px] uppercase font-bold text-gray-400 tracking-wider flex items-center gap-1.5">
        <Clock size={12} className="text-pizza-red" />
        Tus pedidos recientes en este dispositivo
      </h4>
      <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
        {orders.map((ord) => {
          const itemCount = (ord.items || []).reduce((acc, i) => acc + (i.quantity || 1), 0);
          const preview = (ord.items || [])
            .slice(0, 2)
            .map((i) => `${i.quantity}x ${i.name}`)
            .join(", ");
          return (
            <div
              key={ord.id}
              className="bg-gray-50 border border-gray-200 rounded-2xl p-3 space-y-2 text-left"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-extrabold text-pizza-dark block">
                    Orden #{ord.orderNumber}
                    {ord.tableNumber ? ` · ${ord.tableNumber}` : ""}
                  </span>
                  <span className="text-[10px] text-gray-500 block truncate">
                    {preview || `${itemCount} producto(s)`}
                    {(ord.items || []).length > 2 ? ` +${ord.items.length - 2} más` : ""}
                  </span>
                </div>
                <span className="text-xs font-black text-pizza-gold shrink-0">
                  {formatCurrency(ord.total || 0, currency)}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onTrack(ord.id)}
                  className="flex-1 flex items-center justify-center gap-1 bg-white hover:bg-gray-100 text-pizza-dark border border-gray-200 rounded-xl py-1.5 text-[10px] font-bold cursor-pointer transition-colors"
                >
                  <Truck size={11} className="text-pizza-red" />
                  Seguir en vivo
                </button>
                {(ord.items || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => onRepeat(ord)}
                    className="flex-1 flex items-center justify-center gap-1 bg-pizza-red/10 hover:bg-pizza-red text-pizza-red hover:text-white border border-pizza-red/20 rounded-xl py-1.5 text-[10px] font-bold cursor-pointer transition-colors"
                  >
                    <RotateCcw size={11} />
                    Repetir pedido
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Insignia de estado Abierto / Cerrado según horario configurado.
 */
export const OpenStatusBadge = ({ openStatus, compact = false }) => {
  if (!openStatus) return null;
  const open = openStatus.isOpen;
  return (
    <span
      title={openStatus.detailText || openStatus.badgeText}
      className={`inline-flex items-center gap-1.5 rounded-full font-bold border select-none ${
        compact ? "text-[9px] px-2 py-0.5" : "text-[11px] px-3 py-1"
      } ${
        open
          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
          : "bg-amber-50 border-amber-200 text-amber-700"
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${open ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
      <span>{openStatus.badgeText}</span>
      {!compact && open && openStatus.detailText && (
        <span className="font-medium text-emerald-600/80 hidden lg:inline">· {openStatus.detailText}</span>
      )}
    </span>
  );
};
