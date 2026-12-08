import { useEffect, useState } from 'react';

import { supabase } from '../../../utils/supabase';

import {
  Stack,
  useLocalSearchParams,
} from 'expo-router';

import {
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import ProductCard from '@/components/ProductCard';
import FloatingCartBar from '@/components/FloatingCartBar';

import { useCart } from '@/context/CartContext';

import type { Category } from '@/types/category';
import type { Product } from '@/types/product';

export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{
    id: string;
  }>();

  const { totalItems } = useCart();

  const [category, setCategory] =
    useState<Category | undefined>();

  const [categoryProducts, setCategoryProducts] =
    useState<Product[]>([]);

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
        setError(
          'Supabase is not configured. Check your .env file.'
        );
        setLoading(false);
        return;
      }

      const [categoryResult, productResult] =
        await Promise.all([
          supabase
            .from('category')
            .select('id,name,image')
            .eq('id', id)
            .maybeSingle(),

          supabase
            .from('products')
            .select(
              'id,name,image,category_id,quantity,price'
            )
            .eq('category_id', id),
        ]);

      if (!active) return;

      if (categoryResult.error) {
        setError(
          `Category: ${categoryResult.error.message}`
        );
      } else if (productResult.error) {
        setError(
          `Products: ${productResult.error.message}`
        );
      } else {
        const row = categoryResult.data;

        setCategory(
          row
            ? { ...row, id: String(row.id) }
            : undefined
        );

        setCategoryProducts(
          (productResult.data ?? []).map((item) => ({
            ...item,
            id: String(item.id),
            category_id: String(item.category_id),
            price: Number(item.price),
          }))
        );
      }

      setLoading(false);
    }

    void load();

    return () => {
      active = false;
    };
  }, [id]);

  const gridItems: {
    key: string;
    product: Product | null;
  }[] = categoryProducts.map((product) => ({
    key: `product-${product.id}`,
    product,
  }));

  if (gridItems.length % 2 !== 0) {
    gridItems.push({
      key: 'empty-column',
      product: null,
    });
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={['bottom', 'left', 'right']}
    >
      <Stack.Screen
        options={{
          title: category?.name ?? 'Category',
        }}
      />

      <View style={styles.content}>
        {loading ? (
          <Text style={styles.emptyText}>
            Loading products...
          </Text>
        ) : error ? (
          <Text style={styles.emptyText}>
            {error}
          </Text>
        ) : category ? (
          <FlatList
            data={gridItems}
            keyExtractor={(item) => item.key}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={[
              styles.listContent,

              // Extra space when floating cart is visible
              totalItems > 0 &&
                styles.listContentWithCart,
            ]}
            ListHeaderComponent={
              <View style={styles.header}>
                <Text style={styles.heading}>
                  {category.name}
                </Text>

                <Text style={styles.description}>
                  {categoryProducts.length} products
                  available
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.productWrapper}>
                {item.product && (
                  <ProductCard
                    product={item.product}
                  />
                )}
              </View>
            )}
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                No products available in this
                category yet.
              </Text>
            }
          />
        ) : (
          <View style={styles.notFound}>
            <Text style={styles.heading}>
              Category not found
            </Text>

            <Text style={styles.description}>
              No category exists with ID:{' '}
              {id ?? 'unknown'}
            </Text>
          </View>
        )}

        {/* NEW: Floating Cart Bar */}
        <FloatingCartBar />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  content: {
    flex: 1,
    position: 'relative',
  },

  listContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
  },

  // NEW: Prevent cart bar from hiding last product
  listContentWithCart: {
    paddingBottom: 110,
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