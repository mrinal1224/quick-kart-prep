import type { Product } from './product';

export type CartItem = {
  product: Product;
  count: number;
};
