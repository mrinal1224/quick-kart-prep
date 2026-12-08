
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useCart } from '@/context/CartContext';
import type { Product } from '@/types/product';

type ProductCardProps = {
  product: Product;
};

export default function ProductCard({
  product,
}: ProductCardProps) {
  const {
    addToCart,
    decrementQuantity,
    getProductCount,
  } = useCart();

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

      <Text style={styles.quantity}>
        {product.quantity}
      </Text>

      <View style={styles.bottomRow}>
        <Text style={styles.price}>
          ₹{product.price}
        </Text>

        {count === 0 ? (
          <Pressable
            style={styles.addButton}
            onPress={() => addToCart(product)}
            accessibilityRole="button"
            accessibilityLabel={`Add ${product.name} to cart`}
          >
            <Text style={styles.addButtonText}>
              ADD
            </Text>
          </Pressable>
        ) : (
          <View style={styles.quantitySelector}>
            <Pressable
              style={styles.quantityButton}
              onPress={() =>
                decrementQuantity(product.id)
              }
              accessibilityRole="button"
              accessibilityLabel={`Decrease ${product.name} quantity`}
            >
              <Text style={styles.quantityButtonText}>
                −
              </Text>
            </Pressable>

            <Text style={styles.countText}>
              {count}
            </Text>

            <Pressable
              style={styles.quantityButton}
              onPress={() => addToCart(product)}
              accessibilityRole="button"
              accessibilityLabel={`Increase ${product.name} quantity`}
            >
              <Text style={styles.quantityButtonText}>
                +
              </Text>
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
});
