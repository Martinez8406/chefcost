// Legacy hook - re-exports from useBaseProducts for backward compatibility
// This file should be deprecated in favor of useBaseProducts

import { useBaseProducts, BaseProduct, BaseProductWithStatus, getInventoryStatus } from './useBaseProducts';

// Re-export types for backward compatibility
export type InventoryProduct = BaseProduct;
export type InventoryProductWithStatus = BaseProductWithStatus;
export type InventoryAlertStatus = 'red' | 'yellow' | 'ok';
export { getInventoryStatus };

export function useInventoryProducts(userId: string | undefined) {
  const {
    products,
    alertProducts,
    loading,
    addBaseProduct,
    updateBaseProduct,
    deleteBaseProduct,
    hasRedAlert,
    hasYellowAlert,
    refetch,
  } = useBaseProducts(userId);

  return {
    products,
    alertProducts,
    loading,
    addProduct: addBaseProduct,
    updateProduct: updateBaseProduct,
    deleteProduct: deleteBaseProduct,
    hasRedAlert,
    hasYellowAlert,
    refetch,
  };
}
