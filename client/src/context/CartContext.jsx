import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { orderApi } from '../api/orderApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
const GUEST_CART_KEY = 'guest_cart';

const readGuestCart = () => {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const CartProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [cart, setCart] = useState({ items: [], subtotal: 0, totalItems: 0 });
  const [cartLoading, setCartLoading] = useState(false);

  const computeGuestSummary = (guestItems) => {
    const subtotal = Number(
      guestItems
        .reduce((sum, i) => sum + (Number(i.unitPrice) || 0) * (Number(i.quantity) || 1), 0)
        .toFixed(2)
    );
    const totalItems = guestItems.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);
    return { items: guestItems, subtotal, totalItems };
  };

  const fetchCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(computeGuestSummary(readGuestCart()));
      return;
    }

    setCartLoading(true);
    try {
      const guestItems = readGuestCart();
      if (guestItems.length > 0 && user?.role === 'customer') {
        const mergePayload = guestItems.map((g) => ({
          productId: g.product._id,
          quantity: g.quantity,
        }));
        localStorage.removeItem(GUEST_CART_KEY);
        const { data } = await orderApi.mergeCart(mergePayload);
        setCart(data.data);
      } else {
        const { data } = await orderApi.getCart();
        setCart(data.data);
      }
    } catch {
      // Keep UI resilient
    } finally {
      setCartLoading(false);
    }
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addItem = async (product, quantity = 1) => {
    if (product.stock <= 0) {
      toast.error('This product is out of stock');
      return;
    }

    if (!isAuthenticated) {
      const guestItems = readGuestCart();
      const idx = guestItems.findIndex((i) => i.product._id === product._id);
      const unitPrice = product.effectivePrice ?? product.discountPrice ?? product.price;

      if (idx > -1) {
        const nextQty = guestItems[idx].quantity + quantity;
        if (nextQty > product.stock) {
          toast.error(`Only ${product.stock} unit(s) available in stock`);
          return;
        }
        guestItems[idx].quantity = nextQty;
        guestItems[idx].subtotal = Number((nextQty * unitPrice).toFixed(2));
      } else {
        if (quantity > product.stock) {
          toast.error(`Only ${product.stock} unit(s) available in stock`);
          return;
        }
        guestItems.push({
          product,
          quantity,
          unitPrice,
          subtotal: Number((quantity * unitPrice).toFixed(2)),
          outOfStock: false,
        });
      }

      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(guestItems));
      setCart(computeGuestSummary(guestItems));
      toast.success('Added to cart');
      return;
    }

    try {
      const { data } = await orderApi.addToCart(product._id, quantity);
      setCart(data.data);
      toast.success('Added to cart');
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Could not add item to cart'));
    }
  };

  const updateItemQuantity = async (productId, quantity) => {
    if (!isAuthenticated) {
      let guestItems = readGuestCart();
      if (quantity <= 0) {
        guestItems = guestItems.filter((i) => i.product._id !== productId);
      } else {
        guestItems = guestItems.map((i) => {
          if (i.product._id !== productId) return i;
          if (quantity > i.product.stock) {
            toast.error(`Only ${i.product.stock} available in stock`);
            return i;
          }
          return {
            ...i,
            quantity,
            subtotal: Number((quantity * i.unitPrice).toFixed(2)),
          };
        });
      }
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(guestItems));
      setCart(computeGuestSummary(guestItems));
      return;
    }

    try {
      const { data } = await orderApi.updateCartItem(productId, quantity);
      setCart(data.data);
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to update quantity'));
    }
  };

  const removeItem = async (productId) => {
    if (!isAuthenticated) {
      const guestItems = readGuestCart().filter((i) => i.product._id !== productId);
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(guestItems));
      setCart(computeGuestSummary(guestItems));
      toast.success('Removed from cart');
      return;
    }

    try {
      const { data } = await orderApi.removeCartItem(productId);
      setCart(data.data);
      toast.success('Removed from cart');
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to remove item'));
    }
  };

  const clearCartState = () => {
    localStorage.removeItem(GUEST_CART_KEY);
    setCart({ items: [], subtotal: 0, totalItems: 0 });
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        cartLoading,
        fetchCart,
        addItem,
        updateItemQuantity,
        removeItem,
        clearCartState,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
};
