
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { useCart } from '@/context/CartContext';

export default function FloatingCartBar() {
  const router = useRouter();

  const { totalItems, totalAmount } = useCart();

  if (totalItems === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Pressable
        style={styles.cartBar}
        onPress={() => router.push('/cart')}
      >
        <View style={styles.leftSection}>
          <Ionicons
            name="bag-handle-outline"
            size={26}
            color="#FFFFFF"
          />

          <View>
            <Text style={styles.itemCount}>
              {totalItems}{' '}
              {totalItems === 1 ? 'item' : 'items'}
            </Text>

            <Text style={styles.totalAmount}>
              ₹{totalAmount.toFixed(2)}
            </Text>
          </View>
        </View>

        <View style={styles.rightSection}>
          <Text style={styles.viewCartText}>
            View Cart
          </Text>

          <Ionicons
            name="chevron-forward"
            size={20}
            color="#FFFFFF"
          />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    zIndex: 100,
  },

  cartBar: {
    backgroundColor: '#15803D',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 8,

    elevation: 8,
  },

  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  itemCount: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
  },

  totalAmount: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },

  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  viewCartText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
