# Class 4 — Instructor Teaching Script: Shopping Cart & Global State Management

**Project:** QuickKart | **Prerequisites:** React Native components, state, props, Expo Router, Supabase catalogue integration.

**Class aim:** Build a shopping cart that shares state across screens using React Context API. Products come from Supabase; cart state is initially in memory. Persistence, authentication and checkout are later milestones.

**Living script:** Add each implementation step as it is covered. This revision covers Steps 1–3 only; provider integration and UI wiring are not yet implemented in this checkpoint.

## Starting checkpoint

- Home fetches categories from the Supabase `category` table.
- Category screen fetches products from `products` using `category_id`.
- Catalogue data is not imported from local arrays. Types live in `src/types/`.
- Product grid uses an empty layout-only cell when the count is odd.
- ProductCard currently calls an ADD callback that displays a placeholder alert.
- Configure a local `.env` using `.env.example` before running the app. Use the publishable key, not a secret/service-role key.

## Step 1 — Understand the cart and create the context

**Say:** “If every ProductCard keeps its own quantity using useState, how will another screen know which products are in the cart?”

Local state belongs to the component that owns it. It can be lifted to a common ancestor, but passing cart state through multiple intermediate components can become cumbersome. A context lets descendants read a shared value without prop drilling. We will place the provider above the navigation tree so cart state survives navigation while the provider stays mounted.

```text
Supabase → CategoryScreen → ProductCard
                                  │ addToCart(product)
                                  ▼
                              CartProvider
                              CartItem[]
                                  │ useCart()
                   ┌──────────────┼──────────────┐
                HomeScreen   CategoryScreen   CartScreen
```

### 1.1 — Review the types

Existing `src/types/product.ts`:

```ts
export type Product = {
  id: string;
  name: string;
  image: string;
  category_id: string;
  quantity: string;
  price: number;
};
```

Existing `src/types/cart.ts`:

```ts
import type { Product } from './product';

export type CartItem = {
  product: Product;
  count: number;
};
```

Explain the difference: product quantity is the package size (e.g., 500 ml); cart count is the number of packages selected. Three ₹30 milk packets cost ₹90. No product data is fetched by importing a type.

### 1.2 — Create the file

```text
src/
  context/
    CartContext.tsx
  types/
    product.ts
    category.ts
    cart.ts
```

### 1.3 — Define the context contract

In `src/context/CartContext.tsx`, start with:

```tsx
import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from 'react';

import type { CartItem } from '@/types/cart';
import type { Product } from '@/types/product';

type CartContextType = {
  cartItems: CartItem[];
  addToCart: (product: Product) => void;
};
```

The contract defines what consumers can read and call. Start with two properties, then extend it as features are implemented.

### 1.4 — Create the context

Append:

```tsx
const CartContext = createContext<
  CartContextType | undefined
>(undefined);
```

**Explain:** createContext creates a context object, not a state store by itself. The default is undefined so we can detect a consumer outside the provider. The provider supplies the actual value.

## Step 2 — Implement CartProvider and addToCart

Append to the same file:

```tsx
export function CartProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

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

  return (
    <CartContext.Provider
      value={{ cartItems, addToCart }}
    >
      {children}
    </CartContext.Provider>
  );
}
```

### Walk through the logic

- `children: ReactNode` represents the component tree wrapped by the provider.
- `useState<CartItem[]>([])` initializes an empty cart.
- The functional updater receives the latest pending state, avoiding stale state when updates are queued.
- `find` checks if the product ID already exists.
- If it exists, `map` returns a new array and a new object for the updated item.
- Otherwise, the spread operator creates a new array with a new CartItem.
- Never mutate the previous state with push or count++.
- The provider exposes the current state and action to descendants.

### Dry run

Use illustrative products fetched from the catalogue (names and prices are examples):

| Action | Cart state (simplified) |
|---|---|
| Initial | [] |
| ADD Fresh Bananas | Bananas × 1 |
| ADD Fresh Bananas | Bananas × 2 |
| ADD Red Apples | Bananas × 2, Apples × 1 |

Ask students why we compare product IDs rather than object references or names.

## Step 3 — Create a custom hook

Append:

```tsx
export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      'useCart must be used within a CartProvider'
    );
  }

  return context;
}
```

**Explain:** useContext reads the nearest matching provider. The guard gives a clear error when the provider is missing and narrows the TypeScript type. Consumers will use:

```tsx
const { cartItems, addToCart } = useCart();
```

Call hooks at the top level of a React component or custom hook, not inside an event handler.

## Complete file — `src/context/CartContext.tsx` (Steps 1–3)

Use this consolidated reference after explaining the individual code blocks. This is the full file at the current checkpoint, before root layout integration.

```tsx
import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from 'react';

import type { CartItem } from '@/types/cart';
import type { Product } from '@/types/product';

// 1. Define the context type
type CartContextType = {
  cartItems: CartItem[];
  addToCart: (product: Product) => void;
};

// 2. Create the context
const CartContext = createContext<
  CartContextType | undefined
>(undefined);

// 3. Create the provider
export function CartProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // 4. Add product to cart
  const addToCart = (product: Product) => {
    setCartItems((prev) => {
      const existingItem = prev.find(
        (item) => item.product.id === product.id
      );

      // If product already exists, increase count
      if (existingItem) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, count: item.count + 1 }
            : item
        );
      }

      // Otherwise, add a new product
      return [
        ...prev,
        {
          product,
          count: 1,
        },
      ];
    });
  };

  // 5. Provide cart state and functions
  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

// 6. Create a custom hook
export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      'useCart must be used within a CartProvider'
    );
  }

  return context;
}
```

## Checkpoint after Steps 1–3

- Create the context file by combining the code blocks in order.
- Check that imports resolve to the existing domain types.
- Explain the difference between context, provider, state and custom hook.
- Dry-run adding the same product twice and a different product once.
- The ADD button is not connected yet. Actual cross-screen testing requires the next step.
- No cart data is written to Supabase; restarting the app resets in-memory state.

**Next checkpoint:** Wrap the root layout in CartProvider, connect the ADD callback in CategoryScreen and test with actual Supabase products. Then extend cart actions and build the cart UI incrementally.
