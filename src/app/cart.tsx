
import {
  View,
  Text,
  Image,
  FlatList,
  Pressable,
  StyleSheet,
} from 'react-native';

import { Stack, useRouter } from 'expo-router';

import { SafeAreaView } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';

import { useCart } from '@/context/CartContext';

export default function CartScreen() {
  const router = useRouter();

  const {
    cartItems,
    totalItems,
    totalAmount,
  } = useCart();

  return (
    <SafeAreaView
      style={styles.container}
      edges={['bottom', 'left', 'right']}
    >
      <Stack.Screen
        options={{
          title: 'My Cart',
        }}
      />

      {cartItems.length === 0 ? (
        // Empty Cart
        <View style={styles.emptyContainer}>
          <Ionicons
            name="cart-outline"
            size={80}
            color="#9CA3AF"
          />

          <Text style={styles.emptyTitle}>
            Your cart is empty
          </Text>

          <Text style={styles.emptyDescription}>
            Add some products to get started.
          </Text>

          <Pressable
            style={styles.shopButton}
            onPress={() => router.replace('/')}
          >
            <Text style={styles.shopButtonText}>
              Start Shopping
            </Text>
          </Pressable>
        </View>
      ) : (
        // Cart has products
        <View style={styles.content}>
          <FlatList
            data={cartItems}
            keyExtractor={(item) => item.product.id}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={
              <View style={styles.header}>
                <Text style={styles.heading}>
                  Your Cart
                </Text>

                <Text style={styles.description}>
                  {totalItems}{' '}
                  {totalItems === 1 ? 'item' : 'items'}{' '}
                  in your cart
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.cartItem}>
                <Image
                  source={{
                    uri: item.product.image,
                  }}
                  style={styles.productImage}
                  resizeMode="cover"
                />

                <View style={styles.productDetails}>
                  <Text style={styles.productName}>
                    {item.product.name}
                  </Text>

                  <Text style={styles.productQuantity}>
                    {item.product.quantity}
                  </Text>

                  <Text style={styles.productPrice}>
                    ₹{item.product.price} × {item.count}
                  </Text>
                </View>

                <Text style={styles.itemTotal}>
                  ₹{(
                    item.product.price * item.count
                  ).toFixed(2)}
                </Text>
              </View>
            )}
          />

          {/* Cart Total */}
          <View style={styles.footer}>
            <Text style={styles.totalLabel}>
              Cart Total
            </Text>

            <Text style={styles.totalAmount}>
              ₹{totalAmount.toFixed(2)}
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6F8',
  },

  content: {
    flex: 1,
  },

  listContent: {
    padding: 16,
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
    fontSize: 14,
    color: '#6B7280',
    marginTop: 6,
  },

  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    gap: 12,
  },

  productImage: {
    width: 75,
    height: 75,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },

  productDetails: {
    flex: 1,
  },

  productName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#18181B',
  },

  productQuantity: {
    fontSize: 12,
    color: '#71717A',
    marginTop: 4,
  },

  productPrice: {
    fontSize: 14,
    color: '#374151',
    marginTop: 6,
  },

  itemTotal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#18181B',
  },

  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },

  totalLabel: {
    fontSize: 17,
    fontWeight: '600',
    color: '#18181B',
  },

  totalAmount: {
    fontSize: 22,
    fontWeight: '700',
    color: '#15803D',
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },

  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#18181B',
    marginTop: 16,
  },

  emptyDescription: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
  },

  shopButton: {
    backgroundColor: '#15803D',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 24,
  },

  shopButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
