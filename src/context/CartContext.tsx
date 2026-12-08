
import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from 'react';

import type { CartItem } from '@/types/cart';
import type { Product } from '@/types/product';

// 1. Define the Context Type
type CartContextType = {
  cartItems: CartItem[];
  addToCart: (product: Product) => void;
  decrementQuantity: (productId: string) => void;
  getProductCount: (productId: string) => number;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  totalItems: number;
  totalAmount: number;
};

// 2. Create Context
const CartContext = createContext<
  CartContextType | undefined
>(undefined);

// 3. Create Provider
export function CartProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // Add a product or increase its quantity
  const addToCart = (product: Product) => {
    setCartItems((prev) => {
      const existingItem = prev.find(
        (item) => item.product.id === product.id
      );

      if (existingItem) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, count: item.count + 1 }
            : item
        );
      }

      return [
        ...prev,
        {
          product,
          count: 1,
        },
      ];
    });
  };

  // Decrease quantity or remove product if count becomes 0
  const decrementQuantity = (productId: string) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, count: item.count - 1 }
            : item
        )
        .filter((item) => item.count > 0)
    );
  };

  // Get the current quantity of a specific product
  const getProductCount = (productId: string) => {
    const item = cartItems.find(
      (item) => item.product.id === productId
    );

    return item?.count ?? 0;
  };

  // NEW: Remove a product completely from the cart
  const removeFromCart = (productId: string) => {
    setCartItems((prev) =>
      prev.filter(
        (item) => item.product.id !== productId
      )
    );
  };

  // NEW: Remove all products from the cart
  const clearCart = () => {
    setCartItems([]);
  };

  // NEW: Calculate total number of items
  const totalItems = cartItems.reduce(
    (total, item) => total + item.count,
    0
  );

  // NEW: Calculate total cart amount
  const totalAmount = cartItems.reduce(
    (total, item) =>
      total + item.product.price * item.count,
    0
  );

  // 4. Expose state and functionalities
  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        decrementQuantity,
        getProductCount,
        removeFromCart,
        clearCart,
        totalItems,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

// 5. Custom Hook to consume CartContext
export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      'useCart must be used within a CartProvider'
    );
  }

  return context;
}
