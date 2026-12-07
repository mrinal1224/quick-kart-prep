# Class 4 — Shopping Cart & Global State Management

**Project:** QuickKart  
**Duration:** 120 minutes  
**Prerequisites:** React Native, props, state, Expo Router and Supabase catalogue integration.  
**End-of-class checkpoint (7 December 2026):** ADD, increment and decrement work through a shared in-memory cart. Stop here today. Floating cart bar, cart screen, totals and persistence are deferred to subsequent classes.

## Class plan

| Time | Topic |
|---|---|
| 0–10 min | Verify Supabase catalogue and existing grid |
| 10–25 min | Local vs shared state, TypeScript types and context |
| 25–50 min | CartProvider, addToCart and immutable updates |
| 50–65 min | Custom hook and provider integration |
| 65–80 min | Connect ADD and test across navigation |
| 80–95 min | Decrement and count lookup |
| 95–115 min | Quantity selector UI |
| 115–120 min | Testing and recap |

## Starting checkpoint

Products come from Supabase's `products` table, filtered by `category_id`. The category table is named `category` (singular). Local product arrays were removed. Configure a local .env using .env.example and a publishable key. The category grid pads odd rows with an invisible layout cell; it is not a database product.

## Step 1 — Understand context and domain types

**Ask:** If each ProductCard owns its count using useState, how will other screens access it? Lifting state to a common ancestor is possible, but context avoids passing the cart through every intermediate component.

```text
RootLayout
  CartProvider (owns cartItems)
    ThemeProvider
      Expo Router Stack
        Home / Category / future CartScreen
```

`createContext` creates a context object, `useState` owns the state, the provider supplies the value, and `useContext` reads the nearest matching provider. The provider's state is technically local state shared with its descendants.

Existing `src/types/cart.ts`:

```ts
import type { Product } from './product';

export type CartItem = {
  product: Product;
  count: number;
};
```

Product.quantity is a package description such as "500 ml"; CartItem.count is the number of packages. Type-only imports do not fetch data and are erased at runtime.

## Step 2 — Create CartProvider and addToCart

Create `src/context/CartContext.tsx`. Define a contract with cartItems and addToCart. The default context value is undefined, while the initial cart state is an empty array.

**Walkthrough:**

- CartContextType describes the value exposed to consumers. The addToCart signature takes a Product and has no useful return value.
- createContext uses a union with undefined to detect a missing provider.
- children: ReactNode describes the renderable subtree passed into the provider.
- useState initializes an empty cart.
- setCartItems(prev => ...) receives the latest pending state. This matters when several updates are queued from one captured state.
- find checks product identity by ID, not name or object reference.
- If a matching item exists, map creates a new array and a new object for that item's incremented count.
- Otherwise spread the previous array and append a new CartItem with count 1.
- Do not mutate prior state with count++ or push. Returning the same reference can cause React to skip updates.
- Provider value exposes state and actions rather than the raw setter, keeping business rules in one place.
- In value={{ ... }}, the outer braces enter JavaScript and the inner braces create an object.

Dry run: ADD Milk → Milk × 1; ADD Milk → Milk × 2; ADD Butter → Milk × 2, Butter × 1.

## Step 3 — Custom hook and initial complete file

useCart reads the nearest CartContext provider. If no provider exists, the guard throws a meaningful error and narrows the TypeScript type to CartContextType. Hooks must be called at the top level of components or custom hooks.

Initial complete CartContext.tsx (historical checkpoint before decrement):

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

## Step 4 — Integrate provider and ADD

### 4.1 Root layout

Import CartProvider and wrap the existing ThemeProvider and navigation Stack. One provider at the root preserves the shared state across ordinary screen navigation while it remains mounted. See the complete final root layout below.

### 4.2 Connect the existing ADD callback

At this intermediate checkpoint, CategoryScreen imports useCart and reads cartItems and addToCart. Replace the placeholder alert with:

```tsx
const { cartItems, addToCart } = useCart();

const handleAdd = (product: Product) => {
  addToCart(product);
};
```

Keep ProductCard's original onAdd prop temporarily. The existing Pressable invokes onAdd(product), which calls handleAdd and updates context.

### 4.3 Test with console logging

```tsx
useEffect(() => {
  console.log('Current Cart:', JSON.stringify(cartItems, null, 2));
}, [cartItems]);
```

Log after state commits rather than immediately after the setter, which may read the old render snapshot. Open a category, add a product twice, then navigate to another category and add another product. Verify the first product remains and has count 2. Instructor confirmed this intermediate checkpoint worked locally. Remove the temporary logger in Step 6.

## Step 5 — Extend quantity management

Add decrementQuantity and getProductCount to the context contract and provider value. Reuse addToCart for incrementing; no duplicate increment action is required.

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

const getProductCount = (productId: string) => {
  const item = cartItems.find(
    (item) => item.product.id === productId
  );
  return item?.count ?? 0;
};
```

Explain method chaining: map reduces the matching count, filter removes zero-count entries. Optional chaining avoids reading count on undefined; nullish coalescing returns 0 when the product is absent. Dry run Butter × 1 → Butter × 0 → removed. No database update takes place.

## Step 6 — ProductCard quantity selector

ProductCard now consumes useCart directly, and derives count using getProductCount(product.id). It does not keep a duplicate local quantity state.

- Count 0: show ADD.
- Positive count: show minus, count, plus.
- Plus calls addToCart(product); minus calls decrementQuantity(product.id).
- At zero, the cart entry disappears and ADD reappears.
- Provide accessible button labels and keep controls compact for the two-column grid.
- Remove the intermediate onAdd prop, handleAdd callback, Alert and temporary cart logger from CategoryScreen. Keep Supabase fetching and the invisible grid cell unchanged.

This is a deliberate move from passing callbacks through props (Step 4) to direct context consumption (Step 6). ProductCard is now dependent on a CartProvider ancestor.

## Complete final application files

These snapshots match the implemented end-of-class checkpoint.

### src/context/CartContext.tsx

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

### src/app/_layout.tsx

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

### src/components/ProductCard.tsx

```tsx
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useCart } from '@/context/CartContext';
import type { Product } from '@/types/product';

type ProductCardProps = {
  product: Product;
};

export default function ProductCard({ product }: ProductCardProps) {
  const { addToCart, decrementQuantity, getProductCount } = useCart();
  const count = getProductCount(product.id);

  return (
    <View style={styles.card}>
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: product.image }}
          style={styles.image}
          resizeMode="cover"
          accessibilityLabel={product.name}
        />
      </View>

      <Text style={styles.name} numberOfLines={2}>
        {product.name}
      </Text>

      <Text style={styles.quantity}>{product.quantity}</Text>

      <View style={styles.bottomRow}>
        <Text style={styles.price}>₹{product.price}</Text>

        {count === 0 ? (
          <Pressable
            style={styles.addButton}
            onPress={() => addToCart(product)}
            accessibilityRole="button"
            accessibilityLabel={`Add ${product.name} to cart`}
          >
            <Text style={styles.addButtonText}>ADD</Text>
          </Pressable>
        ) : (
          <View style={styles.quantitySelector}>
            <Pressable
              style={styles.quantityButton}
              onPress={() => decrementQuantity(product.id)}
              accessibilityRole="button"
              accessibilityLabel={`Decrease ${product.name} quantity`}
            >
              <Text style={styles.quantityButtonText}>−</Text>
            </Pressable>
            <Text style={styles.countText}>{count}</Text>
            <Pressable
              style={styles.quantityButton}
              onPress={() => addToCart(product)}
              accessibilityRole="button"
              accessibilityLabel={`Increase ${product.name} quantity`}
            >
              <Text style={styles.quantityButtonText}>+</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    overflow: 'hidden',
    marginBottom: 10,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: '#18181B',
    minHeight: 40,
  },
  quantity: {
    fontSize: 12,
    color: '#71717A',
    marginTop: 4,
    marginBottom: 12,
  },
  bottomRow: {
    marginTop: 'auto',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    color: '#18181B',
  },
  quantitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16A34A',
    borderRadius: 8,
    minHeight: 36,
  },
  quantityButton: {
    minWidth: 28,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  countText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    minWidth: 18,
    textAlign: 'center',
  },
  addButton: {
    borderWidth: 1,
    borderColor: '#16A34A',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#16A34A',
  },
});
```

### src/app/category/[id].tsx

```tsx
import { useEffect, useState } from 'react';
import { supabase } from '../../../utils/supabase';
import { Stack, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ProductCard from '@/components/ProductCard';
import type { Category } from '@/types/category';
import type { Product } from '@/types/product';

export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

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
                <ProductCard product={item.product} />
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

## Final testing checklist

- Start Expo with the correct local environment variables.
- Open Fruits. Tap ADD and check that the control becomes minus, 1, plus.
- Press plus twice; count becomes 3.
- Press minus three times; ADD returns and item is removed.
- Add products from two different categories, navigate back and reopen the first category; its count should remain.
- Verify odd product rows still have equal-sized cards.
- Restart the app; cart resets because state is in memory.
- Check TypeScript with npx tsc --noEmit if dependencies are installed.

Step 4 was confirmed locally by the instructor. Final Step 6 simulator and type-check verification are pending; GitHub code was updated.

## Oral recap

| Question | Expected answer |
|---|---|
| Does createContext maintain state? | No; useState owns state. |
| Why root provider? | Shares one state across navigation while mounted. |
| Why functional updater? | Next state depends on pending prior state. |
| Why find and map? | Find identity and immutably update matching item. |
| Why filter after decrement? | Remove zero-count items. |
| Why undefined context vs empty array? | Missing provider vs valid empty cart. |
| Why not expose setCartItems? | Centralize cart business rules. |
| Why no local count in ProductCard? | Avoid two competing sources of truth. |
| Does ADD update Supabase? | No, only shared React state. |
| Does cart survive app restart? | Not yet. |

## Stop point and next class

End today's class at the functional ProductCard quantity selector. Next class (8 December 2026): derive total item count and subtotal, build a floating View Cart bar, and implement the cart screen. No persistence, authentication or checkout today.
