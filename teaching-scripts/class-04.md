# Class 4 — Instructor Teaching Script: Shopping Cart & Global State Management

**Project:** QuickKart | **Prerequisites:** React Native components, state, props, Expo Router, Supabase catalogue integration.

**Class aim:** Build a shopping cart that shares state across screens using React Context API. Products come from Supabase; cart state is initially in memory. Persistence, authentication and checkout are later milestones.

**Living script:** Add each implementation step as it is covered. This revision covers Steps 1–5, including provider integration, ADD wiring and quantity-management context actions.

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


## Instructor deep dive — Line-by-line CartContext walkthrough

Use after the complete file checkpoint, before integrating the provider.

| Code | Explanation |
|---|---|
| `createContext` | Creates a context object; it does not create or maintain state. |
| `useContext` | Reads the value of the nearest matching provider above the consumer. |
| `useState` | Stores cart state in the provider component. |
| `type ReactNode` | Describes renderable children, including elements, strings, numbers, fragments and null. |
| `import type { CartItem }` and `Product` | Type-only imports are erased at runtime; products themselves come from Supabase. |
| `type CartContextType` | Defines the contract exposed to consumers, not an implementation. |
| `cartItems: CartItem[]` | Array of selected product snapshots and package counts. |
| `addToCart: (product: Product) => void` | Action accepts a Product and exposes no useful return value. |
| `createContext<CartContextType \| undefined>(undefined)` | Union type permits a missing-provider default; this is distinct from the initial empty cart. |
| `export function CartProvider({ children }: { children: ReactNode })` | Exported React component accepts a destructured, typed children prop. |
| `useState<CartItem[]>([])` | Initial cart is empty. State is local to the provider but shared with its descendants through context. |
| `const addToCart = (product: Product) =>` | Receives the actual product passed from the catalogue UI. |
| `setCartItems((prev) => ...)` | Functional updater receives the latest pending state, preventing stale-state errors for queued updates. |
| `prev.find(item => item.product.id === product.id)` | Finds first matching product by stable ID; returns undefined if absent. |
| `if (existingItem)` | A matching object is truthy, so enter the increment branch. |
| `return prev.map(...)` | Returns a new array; leaves the previous array unchanged. |
| `{ ...item, count: item.count + 1 }` | Copies the matching object and overwrites its count with the incremented value. |
| `: item` | Preserves the unchanged item and its reference. |
| `return [...prev, { product, count: 1 }]` | New array with existing items and a new cart item; product is shorthand for product: product. |
| `<CartContext.Provider value={{ cartItems, addToCart }}>` | Supplies state and action to descendants. Outer braces enter JavaScript in JSX; inner braces create an object. |
| `{children}` | Renders the wrapped application subtree. |
| `export function useCart()` | Custom hook standardizes consumption and encapsulates the context. |
| `const context = useContext(CartContext)` | Reads the nearest provider, or the default undefined if none exists. |
| `if (!context) throw new Error(...)` | Fails clearly when provider is missing and narrows the type. |
| `return context` | Returns a valid CartContextType after the guard. |

### Teaching notes

**Functional updates:** When multiple state updates are queued using the same captured state, direct updates may overwrite each other. Functional updaters receive pending state in sequence. Three queued increments from zero should reach three. Separate user clicks do not necessarily exhibit the stale-state issue.

**Immutability:** Do not write existingItem.count++ and return prev. React may skip a state update when Object.is compares the same array reference. Our map creates a new array, a new object for the changed item, and preserves unchanged item references.

**Dry run:** Start with Milk × 2, Butter × 1, Bread × 3. Adding Butter finds its ID, maps over all three items, returns Milk unchanged, creates Butter × 2, and returns Bread unchanged. Adding a new product uses the append branch. Never confuse package quantity with cart count.

**Why expose actions rather than setCartItems?** Keep cart business rules centralized in the provider; consumers use the public actions. For this small teaching example, no context memoization is necessary.

**Render flow after integration:** Supabase product → CategoryScreen → ProductCard ADD callback → addToCart → state update → provider re-render → context consumers receive new value. Context itself does not write to Supabase. Cart state lasts while the provider stays mounted and resets on application restart.

### Quick oral assessment

1. Does createContext manage state? No; useState owns it.
2. Why compare IDs rather than names or object references? Stable product identity.
3. Why use find and map? Detect existence and immutably update the matching item.
4. Why is default context undefined while initial cart is an empty array? Missing provider versus valid empty cart.
5. Why not expose the raw setter? Centralized business logic.
6. Will cart persist after restart? No, persistence is a later milestone.
7. Does adding a product update Supabase? No, catalogue and cart state have separate responsibilities.

**Checkpoint:** This is an explanation of the existing Steps 1–3 file only. No additional application implementation is introduced.


## Step 4 — Integrate CartProvider and connect the ADD button

**Goal:** Make the cart available across navigation and verify real Supabase products enter shared state. Do not implement quantity controls or the cart screen yet.

### 4.1 Root layout

Import CartProvider in `src/app/_layout.tsx` and wrap the existing ThemeProvider and Stack with it. Root placement keeps one provider mounted during ordinary screen navigation. State belongs to the provider; mounting independent providers in different screens would create independent carts.

Complete updated file:

```tsx
import { Stack, DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';

import { CartProvider } from '@/context/CartContext';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <CartProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      </ThemeProvider>
    </CartProvider>
  );
}

```

### 4.2 Connect CategoryScreen

Import useCart, call it at the top level of CategoryScreen and replace the placeholder alert with addToCart(product). Remove the unused Alert import. Keep the current Supabase queries and invisible grid cell layout unchanged.

ProductCard already accepts an onAdd callback and invokes onAdd(product) when ADD is pressed. No ProductCard changes are required.

### 4.3 Temporary logging and testing

Add a useEffect with cartItems as the dependency. It runs on mount and after committed changes to cartItems. Logging immediately after addToCart may show the previous render's state because the state update is scheduled. Remove the temporary effect once the cart UI provides visible feedback.

Complete updated `src/app/category/[id].tsx`:

```tsx
import { useEffect, useState } from 'react';
import { supabase } from '../../../utils/supabase';
import { Stack, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCart } from '@/context/CartContext';
import ProductCard from '@/components/ProductCard';
import type { Category } from '@/types/category';
import type { Product } from '@/types/product';

export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { cartItems, addToCart } = useCart();

  useEffect(() => {
    console.log('Current Cart:', JSON.stringify(cartItems, null, 2));
  }, [cartItems]);

  const [category, setCategory] = useState<Category | undefined>();
  const [categoryProducts, setCategoryProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setCategory(undefined);
    setCategoryProducts([]);
    async function load() {
      if (!supabase) {
        setError('Supabase is not configured. Check your .env file.');
        setLoading(false);
        return;
      }
      const [categoryResult, productResult] = await Promise.all([
        supabase.from('category').select('id,name,image').eq('id', id).maybeSingle(),
        supabase.from('products').select('id,name,image,category_id,quantity,price').eq('category_id', id),
      ]);
      if (!active) return;
      if (categoryResult.error) setError(`Category: ${categoryResult.error.message}`);
      else if (productResult.error) setError(`Products: ${productResult.error.message}`);
      else {
        const row = categoryResult.data;
        setCategory(row ? { ...row, id: String(row.id) } : undefined);
        setCategoryProducts((productResult.data ?? []).map(item => ({
          ...item, id: String(item.id), category_id: String(item.category_id), price: Number(item.price),
        })));
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [id]);

  // Pad only the UI list, never the actual products from Supabase.
  const gridItems: { key: string; product: Product | null }[] =
    categoryProducts.map(product => ({ key: `product-${product.id}`, product }));

  if (gridItems.length % 2 !== 0) {
    gridItems.push({ key: 'empty-column', product: null });
  }

  const handleAdd = (product: Product) => {
    addToCart(product);
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: category?.name ?? 'Category' }} />

      {loading ? <Text style={styles.emptyText}>Loading products...</Text> : error ? <Text style={styles.emptyText}>{error}</Text> : category ? (
        <FlatList
          data={gridItems}
          keyExtractor={(item) => item.key}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.header}>
              <Text style={styles.heading}>{category.name}</Text>
              <Text style={styles.description}>
                {categoryProducts.length} products available
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.productWrapper}>
              {item.product && (
                <ProductCard product={item.product} onAdd={handleAdd} />
              )}
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No products available in this category yet.
            </Text>
          }
        />
      ) : (
        <View style={styles.notFound}>
          <Text style={styles.heading}>Category not found</Text>
          <Text style={styles.description}>
            No category exists with ID: {id ?? 'unknown'}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
  },
  header: {
    marginBottom: 20,
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: '#18181B',
  },
  description: {
    marginTop: 6,
    fontSize: 14,
    color: '#6B7280',
  },
  row: {
    gap: 12,
    marginBottom: 12,
  },
  productWrapper: {
    flex: 1,
    minWidth: 0,
  },
  emptyText: {
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 40,
    fontSize: 15,
  },
  notFound: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
});

```

### Execution flow

ProductCard ADD → onAdd(product) → CategoryScreen handleAdd → addToCart(product) → functional state update → provider supplies updated value → consumers receive updated cartItems.

### Test checkpoint

1. Start Expo with the configured local Supabase environment.
2. Open Fruits and press ADD on one product. Console shows one CartItem with count 1.
3. Press ADD on the same product again. Count becomes 2, not a duplicate item.
4. Go back and open Dairy. Add another product. The previous item remains in the cart.
5. Restart the application. The in-memory cart resets.

Expected simplified state after bananas twice and butter once: [{ product: bananaProduct, count: 2 }, { product: butterProduct, count: 1 }]. Actual products, IDs and prices come from Supabase. The ADD button label does not change yet. Do not write cart data into the database.

**Next checkpoint:** Add decrement and quantity controls, then derive totals and build the cart screen. Runtime testing is to be performed locally.


## Step 5 — Extend cart quantity management

**Starting checkpoint:** Instructor confirmed Step 4 works locally: actual Supabase products enter the cart and state survives navigation. This step extends the context only; the quantity selector UI is the next checkpoint.

### 5.1 Context contract

Add two actions to CartContextType:

```tsx
decrementQuantity: (productId: string) => void;
getProductCount: (productId: string) => number;
```

Reuse addToCart(product) for the plus button, because it already increments an existing product. There is no need for a duplicate increment action.

### 5.2 Decrement and remove

```tsx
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
```

Explain method chaining: map creates a new array with the selected count reduced by one; filter returns only positive-count items. Both operations are immutable. Example: Milk × 2, Butter × 1, Bread × 3 becomes Milk × 2, Butter × 0, Bread × 3 after map, then Milk × 2 and Bread × 3 after filter. Calling decrement for an absent ID leaves the logical cart contents unchanged.

### 5.3 Get count

```tsx
const getProductCount = (productId: string) => {
  const item = cartItems.find(
    (item) => item.product.id === productId
  );

  return item?.count ?? 0;
};
```

find returns the matching item or undefined. Optional chaining avoids accessing count on undefined; nullish coalescing defaults to 0 only for null or undefined. This reads the current render's cart state; do not store a separate quantity state in every ProductCard.

### 5.4 Complete updated src/context/CartContext.tsx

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
  decrementQuantity: (productId: string) => void;
  getProductCount: (productId: string) => number;
};

const CartContext = createContext<
  CartContextType | undefined
>(undefined);

export function CartProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // Add a new product or increment its count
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

  // NEW: Decrease quantity or remove product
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

  // NEW: Get current product count
  const getProductCount = (productId: string) => {
    const item = cartItems.find(
      (item) => item.product.id === productId
    );

    return item?.count ?? 0;
  };

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        decrementQuantity,
        getProductCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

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

### Checkpoint and testing

Replace the local context file, ensure TypeScript reports no new errors, and verify that existing ADD behaviour and navigation still work. Dry run the new action: add a product twice, decrement once (count 1), decrement again (item removed, getProductCount returns 0). The decrement action is not wired to the UI yet, so interactive testing of it will happen in the next step. No database changes or local product arrays.

**Next checkpoint:** Wire ProductCard quantity selector using the context actions and current count; retain existing Supabase fetching and grid layout.
