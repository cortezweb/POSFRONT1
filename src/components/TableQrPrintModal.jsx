import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { getRestaurantId } from "../firebase/tenant";
import { X, Printer, Download, Copy, Check, QrCode, ExternalLink } from "lucide-react";

const buildTableUrl = (restaurantId, tableName) => {
  const origin = window.location.origin;
  const params = new URLSearchParams();
  if (restaurantId) params.set("r", restaurantId);
  if (tableName) params.set("mesa", tableName);
  return `${origin}/?${params.toString()}`;
};

/**
 * Modal para visualizar, copiar enlace, descargar PNG o imprimir tarjetas QR por mesa.
 */
export const TableQrPrintModal = ({ tables, restaurantName = "GloryChef", onClose }) => {
  const restaurantId = getRestaurantId();
  const [qrMap, setQrMap] = useState({});
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const generateAll = async () => {
      const entries = await Promise.all(
        tables.map(async (t) => {
          const url = buildTableUrl(restaurantId, t.name);
          const dataUrl = await QRCode.toDataURL(url, {
            width: 360,
            margin: 2,
            color: { dark: "#131313", light: "#ffffff" }
          });
          return [t.id, { url, dataUrl }];
        })
      );
      if (!cancelled) setQrMap(Object.fromEntries(entries));
    };
    generateAll();
    return () => { cancelled = true; };
  }, [tables, restaurantId]);

  const handleCopy = async (id, url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      window.prompt("Copia el enlace de la mesa:", url);
    }
  };

  const handleDownloadPng = (table, dataUrl) => {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `QR-${restaurantId}-${table.name.replace(/\s+/g, "_")}.png`;
    a.click();
  };

  const handlePrintCards = () => {
    const win = window.open("", "_blank", "width=960,height=720");
    if (!win) {
      alert("Permite las ventanas emergentes para imprimir las tarjetas QR.");
      return;
    }

    const cardsHtml = tables
      .map((t) => {
        const entry = qrMap[t.id];
        if (!entry) return "";
        return `
          <div class="card">
            <div class="brand">${restaurantName}</div>
            <div class="subtitle">MENÚ DIGITAL</div>
            <div class="qr-wrap">
              <img src="${entry.dataUrl}" alt="QR ${t.name}" />
            </div>
            <div class="table-name">${t.name}</div>
            <div class="hint">Escanea con la cámara de tu celular para ver la carta y pedir directo a tu mesa</div>
          </div>
        `;
      })
      .join("");

    win.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Tarjetas QR - ${restaurantName}</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
    body { margin: 0; padding: 18px; background: #f5f5f5; color: #131313; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding: 12px 16px; background: #131313; color: #fff; border-radius: 12px; }
    .toolbar button { background: #ff5200; color: #fff; border: 0; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .card {
      background: #fff;
      border: 2px dashed #d4d4d8;
      border-radius: 18px;
      padding: 18px 14px;
      text-align: center;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .brand { font-size: 16px; font-weight: 900; letter-spacing: 0.04em; text-transform: uppercase; color: #ff5200; }
    .subtitle { font-size: 9px; font-weight: 800; letter-spacing: 0.18em; color: #71717a; margin-top: 2px; }
    .qr-wrap { margin: 12px auto; width: 170px; height: 170px; border: 1px solid #e4e4e7; border-radius: 14px; padding: 8px; display: flex; align-items: center; justify-content: center; }
    .qr-wrap img { width: 100%; height: 100%; object-fit: contain; }
    .table-name { display: inline-block; background: #131313; color: #fff; font-size: 14px; font-weight: 800; padding: 5px 16px; border-radius: 999px; margin-bottom: 8px; }
    .hint { font-size: 10px; color: #52525b; line-height: 1.35; max-width: 200px; margin: 0 auto; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .grid { grid-template-columns: repeat(3, 1fr); gap: 10px; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${restaurantName}</strong> · ${tables.length} tarjeta(s) QR listas para imprimir</span>
    <button onclick="window.print()">Imprimir / Guardar PDF</button>
  </div>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] bg-[#181818] border border-white/10 rounded-3xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-pizza-red/15 text-pizza-red flex items-center justify-center">
              <QrCode size={18} />
            </div>
            <div>
              <h3 className="font-pizza-title font-bold text-sm uppercase text-white">
                Códigos QR de Mesas ({tables.length})
              </h3>
              <p className="text-[11px] text-white/50">
                Al escanear, el cliente entra directo al menú con su mesa ya seleccionada.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintCards}
              disabled={Object.keys(qrMap).length === 0}
              className="flex items-center gap-1.5 bg-pizza-red hover:bg-pizza-red/90 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
            >
              <Printer size={14} /> Imprimir tarjetas
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-white/60 hover:text-white rounded-xl hover:bg-white/5 cursor-pointer"
              aria-label="Cerrar"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {tables.map((t) => {
              const entry = qrMap[t.id];
              return (
                <div
                  key={t.id}
                  className="bg-[#121212] border border-white/10 rounded-2xl p-4 flex flex-col items-center text-center gap-3"
                >
                  <div className="text-xs font-extrabold text-white">{t.name}</div>
                  <div className="w-40 h-40 bg-white rounded-2xl p-2 flex items-center justify-center shadow">
                    {entry ? (
                      <img src={entry.dataUrl} alt={`QR ${t.name}`} className="w-full h-full object-contain" />
                    ) : (
                      <span className="text-[10px] text-gray-400">Generando...</span>
                    )}
                  </div>
                  {entry && (
                    <>
                      <p className="text-[10px] text-white/40 break-all line-clamp-1 w-full" title={entry.url}>
                        {entry.url}
                      </p>
                      <div className="flex items-center gap-1.5 w-full">
                        <button
                          type="button"
                          onClick={() => handleCopy(t.id, entry.url)}
                          className="flex-1 flex items-center justify-center gap-1 bg-white/5 hover:bg-white/10 text-white/80 text-[10px] font-bold py-2 rounded-xl cursor-pointer"
                        >
                          {copiedId === t.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                          {copiedId === t.id ? "Copiado" : "Enlace"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPng(t, entry.dataUrl)}
                          className="flex-1 flex items-center justify-center gap-1 bg-white/5 hover:bg-white/10 text-white/80 text-[10px] font-bold py-2 rounded-xl cursor-pointer"
                        >
                          <Download size={12} /> PNG
                        </button>
                        <a
                          href={entry.url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 bg-white/5 hover:bg-white/10 text-white/80 rounded-xl"
                          title="Probar enlace"
                        >
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
