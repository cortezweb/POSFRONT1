/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect } from "react";
import { rDoc, useRestaurantId } from "../firebase/tenant";
import { onSnapshot } from "firebase/firestore";
import { getProductPriceWithExtras } from "../utils/formatters";
import { applyBranding } from "../utils/branding";
import {
  loadClientProfile,
  saveClientProfile,
  loadRecentOrders,
  saveRecentOrder,
  resolveTableFromUrl
} from "../utils/clientStorage";

const CartContext = createContext();

export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
  const restaurantId = useRestaurantId();
  const initialUrlTable = resolveTableFromUrl();
  const initialProfile = loadClientProfile(restaurantId);

  const [cart, setCart] = useState([]);
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0); // Porcentaje (0-100)
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingDistance, setShippingDistance] = useState(0);
  const [urlTableName, setUrlTableName] = useState(initialUrlTable);
  const [serviceMode, setServiceMode] = useState(initialUrlTable ? "dinein" : "pickup"); // 'pickup' | 'delivery' | 'dinein'
  const [tableNumber, setTableNumber] = useState(initialUrlTable);
  const [customerName, setCustomerName] = useState(initialProfile?.customerName || "");
  const [customerPhone, setCustomerPhone] = useState(initialProfile?.customerPhone || "");
  const [customerAddress, setCustomerAddress] = useState(initialProfile?.customerAddress || "");
  const [customerCoords, setCustomerCoords] = useState(initialProfile?.customerCoords || null);
  const [recentOrders, setRecentOrders] = useState(() => loadRecentOrders(restaurantId));
  const [loadedRid, setLoadedRid] = useState(restaurantId);

  // Sincronizar perfil y pedidos recientes cuando cambia de restaurante (sin setState en effect)
  if (loadedRid !== restaurantId) {
    setLoadedRid(restaurantId);
    const p = loadClientProfile(restaurantId);
    setCustomerName(p?.customerName || "");
    setCustomerPhone(p?.customerPhone || "");
    setCustomerAddress(p?.customerAddress || "");
    setCustomerCoords(p?.customerCoords || null);
    setRecentOrders(loadRecentOrders(restaurantId));
  }
  
  // Parámetros del negocio leídos en tiempo real de Firestore
  const [businessConfig, setBusinessConfig] = useState({
    name: "GloryChef",
    currency: "BOB",
    whatsappNumber: "+59177777777",
    vCardEnabled: true,
    yapeQrUrl: "",
    maintenanceMessage: "El local se encuentra cerrado temporalmente.",
    tax: { taxEnabled: true, taxRate: 13, taxIncluded: true, taxName: "IVA" },
    discounts: {
      coupons: { "BOLIVIA50": 10, "BIENVENIDO": 5 },
      autoDiscounts: [
        { minAmount: 150, discountPercent: 5 },
        { minAmount: 300, discountPercent: 10 },
        { minAmount: 500, discountPercent: 15 }
      ]
    },
    shipping: {
      shippingMode: "distance",
      shippingCostPerKm: 2.0,
      businessLocation: { lat: -19.0429, lng: -65.2627 }, // Sucre, Bolivia por defecto
      shippingZones: []
    },
    serviceModes: { delivery: true, pickup: true, dineIn: true, tableNumbers: 15, tableLabel: "Mesa" }
  });

  // Guardar automáticamente los datos del cliente en este dispositivo
  useEffect(() => {
    if (!customerName && !customerPhone && !customerAddress && !customerCoords) return;
    saveClientProfile(restaurantId, {
      customerName,
      customerPhone,
      customerAddress,
      customerCoords
    });
  }, [restaurantId, customerName, customerPhone, customerAddress, customerCoords]);

  const registerRecentOrder = (orderSummary) => {
    const updated = saveRecentOrder(restaurantId, orderSummary);
    setRecentOrders(updated);
  };

  // Suscribirse a los cambios de configuración (del restaurante activo)
  useEffect(() => {
    const docRef = rDoc("config", "settings");
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setBusinessConfig(data);
        applyBranding(data);
        
        // Actualizar título de la pestaña del navegador dinámicamente en todo el proyecto
        if (data.name) {
          document.title = `${data.name} | Menú Digital & POS`;
          
          // Actualizar meta-descripción dinámicamente para mejorar SEO en todo el proyecto
          const metaDesc = document.querySelector('meta[name="description"]');
          if (metaDesc) {
            metaDesc.setAttribute("content", `Ordena tus platos típicos y bebidas favoritas en ${data.name} con nuestra VCard digital integrada. Servicio rápido de delivery, recojo o consumo en local.`);
          }
        }
      }
    }, (error) => {
      console.warn("No se pudo cargar la configuración de Firestore. Usando defaults locales.", error);
    });
    return () => unsubscribe();
  }, [restaurantId]);

  const addToCart = (product, quantity = 1, optionsSelected = {}, comboItems = [], note = "") => {
    // Generar un ID único en el carrito para diferenciar el mismo producto con personalizaciones distintas
    const cleanNote = (note || "").trim();
    const cartId = `${product.id}-${JSON.stringify(optionsSelected)}-${JSON.stringify(comboItems)}${cleanNote ? `-${cleanNote}` : ""}`;

    setCart((prevCart) => {
      const existingItem = prevCart.find((item) => item.cartId === cartId);
      if (existingItem) {
        return prevCart.map((item) =>
          item.cartId === cartId
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      } else {
        // Calcular precio de oferta incluyendo el ajuste de opciones extras y el descuento
        const discount = product.discount || 0;
        const finalPrice = getProductPriceWithExtras(product, optionsSelected);

        return [
          ...prevCart,
          {
            cartId,
            id: product.id,
            name: product.name,
            description: product.description,
            imageUrl: product.imageUrl,
            basePrice: product.price,
            price: finalPrice, // Precio unitario final cobrado
            discount,
            quantity,
            category: product.category,
            optionsSelected,
            comboItems,
            ...(cleanNote ? { note: cleanNote } : {})
          }
        ];
      }
    });
  };

  const removeFromCart = (cartId) => {
    setCart((prevCart) => prevCart.filter((item) => item.cartId !== cartId));
  };

  const updateQuantity = (cartId, newQty) => {
    if (newQty <= 0) {
      removeFromCart(cartId);
      return;
    }
    setCart((prevCart) =>
      prevCart.map((item) =>
        item.cartId === cartId ? { ...item, quantity: newQty } : item
      )
    );
  };

  // Nota para cocina de un producto ya agregado (opcional)
  const updateItemNote = (cartId, note) => {
    const clean = (note || "").trim();
    setCart((prevCart) =>
      prevCart.map((item) => {
        if (item.cartId !== cartId) return item;
        const next = { ...item };
        if (clean) next.note = clean;
        else delete next.note;
        return next;
      })
    );
  };

  const clearCart = () => {
    setCart([]);
    setCouponCode("");
    setCouponDiscount(0);
    setShippingCost(0);
    setShippingDistance(0);
    // Si el cliente entró por QR de mesa, conservamos su mesa preseleccionada
    if (!urlTableName) {
      setTableNumber("");
    }
  };

  const applyCoupon = (code) => {
    const cleanCode = code.trim().toUpperCase();
    const coupons = businessConfig.discounts?.coupons || {};
    if (coupons[cleanCode]) {
      setCouponCode(cleanCode);
      setCouponDiscount(coupons[cleanCode]);
      return { success: true, discount: coupons[cleanCode] };
    }
    return { success: false, message: "Cupón inválido" };
  };

  const removeCoupon = () => {
    setCouponCode("");
    setCouponDiscount(0);
  };

  // Cálculos de Totales
  const getTotals = () => {
    // 1. Subtotal de productos en el carrito (ya incluye descuentos individuales)
    const itemsSubtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

    // 2. Descuento de Cupón (aplica sobre el subtotal de productos)
    const couponDiscountAmount = itemsSubtotal * (couponDiscount / 100);

    // 3. Descuento Automático Progresivo
    // Se evalúa en base al subtotal de productos menos el descuento por cupón
    const subtotalAfterCoupon = itemsSubtotal - couponDiscountAmount;
    let autoDiscountPercent = 0;
    const rules = businessConfig.discounts?.autoDiscounts || [];
    rules.forEach((rule) => {
      if (subtotalAfterCoupon >= rule.minAmount && rule.discountPercent > autoDiscountPercent) {
        autoDiscountPercent = rule.discountPercent;
      }
    });
    const autoDiscountAmount = subtotalAfterCoupon * (autoDiscountPercent / 100);

    const totalDiscountAmount = couponDiscountAmount + autoDiscountAmount;
    const subtotalWithDiscounts = itemsSubtotal - totalDiscountAmount;

    // 4. Impuestos
    let taxAmount = 0;
    const taxRate = businessConfig.tax?.taxRate || 0;
    const taxEnabled = businessConfig.tax?.taxEnabled || false;
    const taxIncluded = businessConfig.tax?.taxIncluded || false;

    if (taxEnabled) {
      if (taxIncluded) {
        // El impuesto ya está en el precio final, se calcula la parte proporcional
        taxAmount = subtotalWithDiscounts - (subtotalWithDiscounts / (1 + taxRate / 100));
      } else {
        // El impuesto se añade al total
        taxAmount = subtotalWithDiscounts * (taxRate / 100);
      }
    }

    // 5. Total
    const subtotalBeforeShipping = taxIncluded 
      ? subtotalWithDiscounts 
      : subtotalWithDiscounts + taxAmount;
      
    // En delivery sumamos los costes de envío
    const finalTotal = serviceMode === "delivery" 
      ? subtotalBeforeShipping + shippingCost 
      : subtotalBeforeShipping;

    return {
      subtotal: itemsSubtotal,
      couponDiscountAmount,
      autoDiscountPercent,
      autoDiscountAmount,
      totalDiscount: totalDiscountAmount,
      subtotalWithDiscounts,
      taxAmount,
      shippingCost: serviceMode === "delivery" ? shippingCost : 0,
      total: Math.max(0, finalTotal)
    };
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        updateItemNote,
        clearCart,
        applyCoupon,
        removeCoupon,
        couponCode,
        couponDiscount,
        shippingCost,
        setShippingCost,
        shippingDistance,
        setShippingDistance,
        serviceMode,
        setServiceMode,
        tableNumber,
        setTableNumber,
        urlTableName,
        setUrlTableName,
        customerName,
        setCustomerName,
        customerPhone,
        setCustomerPhone,
        customerAddress,
        setCustomerAddress,
        customerCoords,
        setCustomerCoords,
        recentOrders,
        registerRecentOrder,
        businessConfig,
        getTotals
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
