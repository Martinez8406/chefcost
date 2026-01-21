import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Package, Plus, Minus, Trash2, Edit2, AlertCircle, Search, ArrowRight, Link2, BellOff, Bell, AlertTriangle } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { InventoryProduct, InventoryProductWithStatus } from '@/hooks/useInventoryProducts';
import { ProductAlias } from '@/hooks/useProductAliases';
import { InvoiceEntry } from '@/types/invoice';
import { ManualGroupDialog } from './ManualGroupDialog';
import { toast } from 'sonner';
import { useLanguage } from '@/hooks/useLanguage';

interface AggregatedInvoiceProduct {
  base_product: string;
  total_quantity: number;
  unit: string;
  invoice_count: number;
  total_weight_kg: number | null;
  total_pieces: number | null;
  invoice_infos: InvoiceInfo[];
  unit_price: number | null; // Latest unit price from invoices
}

// Invoice info for display
interface InvoiceInfo {
  invoice_number: string | null;
  created_at: string;
}

// Combined view: products from invoices with inventory data merged
interface CombinedProduct {
  key: string;
  product_name: string;
  total_weight_kg: number | null;
  total_pieces: number | null;
  total_quantity: number;
  unit: string;
  invoice_count: number;
  invoice_infos: InvoiceInfo[]; // List of invoices containing this product
  inventory_id: string | null;
  status: 'red' | 'yellow' | 'ok' | 'none';
  current_stock: number | null;
  yellow_threshold: number | null;
  red_threshold: number | null;
  // Merged product names (aliases)
  merged_names: string[];
  is_alias: boolean;
  alias_of?: string; // Name of the base product this is merged into
  unit_price: number | null; // Latest unit price from invoices
}

interface InventoryProductManagerProps {
  products: InventoryProductWithStatus[];
  loading: boolean;
  invoices: InvoiceEntry[];
  aliases: ProductAlias[];
  onAdd: (product: Omit<InventoryProduct, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  onUpdate: (id: string, updates: Partial<Omit<InventoryProduct, 'id' | 'created_at' | 'updated_at'>>) => Promise<any>;
  onDelete: (id: string) => Promise<void>;
  onAddAlias: (alias: { base_product_id: string; invoice_name: string }) => Promise<any>;
  onDeleteAlias: (id: string) => Promise<void>;
  onClearAll?: () => Promise<void>;
}

const UNITS: Array<{ value: 'kg' | 'szt' | 'l'; label: string }> = [
  { value: 'kg', label: 'kg' },
  { value: 'szt', label: 'szt' },
  { value: 'l', label: 'l' },
];

// Parse quantity from string like "5 kg", "10 szt", "2.5 l"
function parseQuantity(quantityStr: string | null): { value: number; unit: string } | null {
  if (!quantityStr) return null;
  
  const match = quantityStr.trim().match(/^([\d.,]+)\s*(.*)$/);
  if (!match) return null;
  
  const value = parseFloat(match[1].replace(',', '.'));
  const unit = match[2].toLowerCase().trim() || 'szt';
  
  if (isNaN(value)) return null;
  
  // Normalize units
  let normalizedUnit = unit;
  if (unit.includes('kg') || unit.includes('kilo')) normalizedUnit = 'kg';
  else if (unit.includes('l') || unit.includes('litr')) normalizedUnit = 'l';
  else if (unit.includes('szt') || unit.includes('op') || unit === '' || unit.includes('x')) normalizedUnit = 'szt';
  
  // If quantity has decimal places (e.g., 0.540, 3.78), it's likely kg not pieces
  if (normalizedUnit === 'szt' && !Number.isInteger(value)) {
    normalizedUnit = 'kg';
  }
  
  return { value, unit: normalizedUnit };
}

export function InventoryProductManager({
  products,
  loading,
  invoices,
  aliases,
  onAdd,
  onUpdate,
  onDelete,
  onAddAlias,
  onDeleteAlias,
  onClearAll,
}: InventoryProductManagerProps) {
  const { t } = useLanguage();
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isSubtractDialogOpen, setIsSubtractDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<InventoryProductWithStatus | null>(null);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
  // Quick subtract dialog state
  const [quickSubtractProduct, setQuickSubtractProduct] = useState<CombinedProduct | null>(null);
  const [quickSubtractAmount, setQuickSubtractAmount] = useState('');
  // Quick add dialog state
  const [quickAddProduct, setQuickAddProduct] = useState<CombinedProduct | null>(null);
  const [quickAddAmount, setQuickAddAmount] = useState('');
  // Form state
  const [formData, setFormData] = useState({
    product_name: '',
    unit: 'kg' as 'kg' | 'szt' | 'l',
    current_stock: '',
    yellow_threshold: '',
    red_threshold: '',
  });
  // Subtract form state
  const [subtractFormData, setSubtractFormData] = useState({
    selectedProductId: '',
    amount: '',
  });

  // Aggregate products from all invoices
  const aggregatedInvoiceProducts = useMemo(() => {
    const productMap = new Map<string, AggregatedInvoiceProduct>();
    
    invoices.forEach(invoice => {
      invoice.data.line_items.forEach(item => {
        const productName = item.base_product || item.product_name;
        if (!productName) return;
        
        const normalizedName = productName.toLowerCase().trim();
        const parsed = parseQuantity(item.quantity);
        
        if (parsed) {
          // Determine weight and pieces from invoice data
          let weightKg: number | null = null;
          let pieces: number | null = null;
          
          // If package_weight exists, calculate total weight
          if (item.package_weight && item.package_weight > 0) {
            weightKg = parsed.value * item.package_weight;
            pieces = parsed.value; // The quantity is pieces
          } else if (parsed.unit === 'kg') {
            weightKg = parsed.value;
          } else if (parsed.unit === 'szt') {
            pieces = parsed.value;
          }
          
          // Determine primary unit for aggregation
          let finalUnit = parsed.unit;
          let finalValue = parsed.value;
          
          if (item.package_weight && item.package_weight > 0) {
            finalUnit = 'kg';
            finalValue = parsed.value * item.package_weight;
          }
          
          // Invoice info for this product
          const invoiceInfo: InvoiceInfo = {
            invoice_number: invoice.data.invoice_number,
            created_at: invoice.createdAt.toISOString(),
          };
          
          const existing = productMap.get(normalizedName);
          if (existing) {
            // Aggregate all values
            existing.invoice_count += 1;
            if (existing.unit === finalUnit) {
              existing.total_quantity += finalValue;
            }
            // Accumulate weight and pieces separately
            if (weightKg !== null) {
              existing.total_weight_kg = (existing.total_weight_kg || 0) + weightKg;
            }
            if (pieces !== null) {
              existing.total_pieces = (existing.total_pieces || 0) + pieces;
            }
            // Update unit_price to the latest value (if available)
            if (item.unit_price !== null && item.unit_price !== undefined) {
              existing.unit_price = item.unit_price;
            }
            // Add invoice info if not already added (avoid duplicates for same invoice)
            const alreadyHasInvoice = existing.invoice_infos.some(
              info => info.invoice_number === invoiceInfo.invoice_number && info.created_at === invoiceInfo.created_at
            );
            if (!alreadyHasInvoice) {
              existing.invoice_infos.push(invoiceInfo);
            }
          } else {
            productMap.set(normalizedName, {
              base_product: productName,
              total_quantity: finalValue,
              unit: finalUnit,
              invoice_count: 1,
              total_weight_kg: weightKg,
              total_pieces: pieces,
              invoice_infos: [invoiceInfo],
              unit_price: item.unit_price ?? null,
            });
          }
        }
      });
    });
    
    return Array.from(productMap.values()).sort((a, b) => 
      a.base_product.localeCompare(b.base_product, 'pl')
    );
  }, [invoices]);


  // Get inventory product name by id
  const inventoryProductNames = useMemo(() => {
    const lookup = new Map<string, string>();
    products.forEach(p => {
      lookup.set(p.id, p.product_name);
    });
    return lookup;
  }, [products]);

  // Combine invoice products with inventory data, respecting aliases
  const combinedProducts = useMemo(() => {
    const combined: CombinedProduct[] = [];
    const addedInventoryIds = new Set<string>();
    const addedInvoiceNames = new Set<string>();
    
    // Build a map: base_product_id -> list of normalized invoice names (aliases)
    const baseProductAliasMap = new Map<string, string[]>();
    aliases.forEach(alias => {
      const existing = baseProductAliasMap.get(alias.base_product_id) || [];
      existing.push(alias.normalized_name);
      baseProductAliasMap.set(alias.base_product_id, existing);
    });
    
    // Set of all aliased invoice product names (these will be merged into base products)
    const aliasedInvoiceNames = new Set<string>();
    aliases.forEach(alias => {
      aliasedInvoiceNames.add(alias.normalized_name);
    });

    // FIRST: Add all inventory products with their merged alias quantities
    products.forEach(invProduct => {
      const normalizedInventoryName = invProduct.product_name.toLowerCase().trim();
      const productAliasNames = baseProductAliasMap.get(invProduct.id) || [];
      
      // Start with quantities from invoice matching this inventory product's name
      let mergedWeightKg: number | null = null;
      let mergedPieces: number | null = null;
      let mergedQuantity = 0;
      let mergedInvoiceCount = 0;
      let mergedUnitPrice: number | null = null;
      const mergedNames: string[] = [];
      let mergedInvoiceInfos: InvoiceInfo[] = [];
      
      // Find invoice product matching inventory name
      const directMatch = aggregatedInvoiceProducts.find(
        p => p.base_product.toLowerCase().trim() === normalizedInventoryName
      );
      
      if (directMatch) {
        if (directMatch.total_weight_kg !== null) {
          mergedWeightKg = (mergedWeightKg || 0) + directMatch.total_weight_kg;
        }
        if (directMatch.total_pieces !== null) {
          mergedPieces = (mergedPieces || 0) + directMatch.total_pieces;
        }
        mergedQuantity += directMatch.total_quantity;
        mergedInvoiceCount += directMatch.invoice_count;
        mergedInvoiceInfos = [...mergedInvoiceInfos, ...directMatch.invoice_infos];
        if (directMatch.unit_price !== null) {
          mergedUnitPrice = directMatch.unit_price;
        }
        addedInvoiceNames.add(normalizedInventoryName);
      }
      
      // Add quantities from all aliases
      productAliasNames.forEach(aliasNormalizedName => {
        const aliasInvoiceProduct = aggregatedInvoiceProducts.find(
          p => p.base_product.toLowerCase().trim() === aliasNormalizedName
        );
        if (aliasInvoiceProduct) {
          mergedNames.push(aliasInvoiceProduct.base_product);
          if (aliasInvoiceProduct.total_weight_kg !== null) {
            mergedWeightKg = (mergedWeightKg || 0) + aliasInvoiceProduct.total_weight_kg;
          }
          if (aliasInvoiceProduct.total_pieces !== null) {
            mergedPieces = (mergedPieces || 0) + aliasInvoiceProduct.total_pieces;
          }
          mergedQuantity += aliasInvoiceProduct.total_quantity;
          mergedInvoiceCount += aliasInvoiceProduct.invoice_count;
          mergedInvoiceInfos = [...mergedInvoiceInfos, ...aliasInvoiceProduct.invoice_infos];
          if (aliasInvoiceProduct.unit_price !== null) {
            mergedUnitPrice = aliasInvoiceProduct.unit_price;
          }
          addedInvoiceNames.add(aliasNormalizedName);
        }
      });
      
      combined.push({
        key: invProduct.id,
        product_name: invProduct.product_name,
        total_weight_kg: mergedWeightKg,
        total_pieces: mergedPieces,
        total_quantity: mergedQuantity,
        unit: invProduct.unit,
        invoice_count: mergedInvoiceCount,
        invoice_infos: mergedInvoiceInfos,
        inventory_id: invProduct.id,
        status: invProduct.status,
        current_stock: invProduct.current_stock,
        yellow_threshold: invProduct.yellow_threshold,
        red_threshold: invProduct.red_threshold,
        merged_names: mergedNames,
        is_alias: false,
        unit_price: mergedUnitPrice,
      });
      addedInventoryIds.add(invProduct.id);
    });

    // SECOND: Add invoice products that are not in inventory and not aliased to any inventory product
    aggregatedInvoiceProducts.forEach(invoiceProduct => {
      const normalizedName = invoiceProduct.base_product.toLowerCase().trim();
      
      // Skip if already added (matched to inventory or is an alias)
      if (addedInvoiceNames.has(normalizedName)) {
        return;
      }
      
      // Skip if this is an alias of some inventory product
      if (aliasedInvoiceNames.has(normalizedName)) {
        return;
      }

      combined.push({
        key: normalizedName,
        product_name: invoiceProduct.base_product,
        total_weight_kg: invoiceProduct.total_weight_kg,
        total_pieces: invoiceProduct.total_pieces,
        total_quantity: invoiceProduct.total_quantity,
        unit: invoiceProduct.unit,
        invoice_count: invoiceProduct.invoice_count,
        invoice_infos: invoiceProduct.invoice_infos,
        inventory_id: null,
        status: 'none',
        current_stock: null,
        yellow_threshold: null,
        red_threshold: null,
        merged_names: [],
        is_alias: false,
        unit_price: invoiceProduct.unit_price,
      });
    });

    return combined.sort((a, b) => a.product_name.localeCompare(b.product_name, 'pl'));
  }, [aggregatedInvoiceProducts, products, aliases]);

  // Find similar products for merging (simple word-based matching)

  // Filter combined products by search
  const filteredProducts = useMemo(() => {
    if (!invoiceSearchQuery.trim()) return combinedProducts;
    const query = invoiceSearchQuery.toLowerCase();
    return combinedProducts.filter(p => 
      p.product_name.toLowerCase().includes(query)
    );
  }, [combinedProducts, invoiceSearchQuery]);

  // Calculate total quantity for filtered products using effective_stock
  const totalFilteredQuantity = useMemo(() => {
    let totalWeightKg = 0;
    let totalPieces = 0;
    
    filteredProducts.forEach(p => {
      const productUnit = p.unit || 'szt';
      
      // For inventory products, use effective_stock from the products hook
      if (p.inventory_id) {
        const invProduct = products.find(prod => prod.id === p.inventory_id);
        if (invProduct) {
          if (productUnit === 'kg' || productUnit === 'l') {
            totalWeightKg += invProduct.effective_stock;
          } else if (productUnit === 'szt') {
            totalPieces += invProduct.effective_stock;
          }
        }
      } else {
        // For non-inventory products, use invoice quantities
        if (p.total_weight_kg !== null) {
          totalWeightKg += p.total_weight_kg;
        }
        if (p.total_pieces !== null) {
          totalPieces += p.total_pieces;
        }
      }
    });
    
    return { totalWeightKg, totalPieces };
  }, [filteredProducts, products]);


  const resetForm = () => {
    setFormData({
      product_name: '',
      unit: 'kg',
      current_stock: '',
      yellow_threshold: '',
      red_threshold: '',
    });
  };

  const validateForm = (): boolean => {
    const currentStock = parseFloat(formData.current_stock);
    const yellowThreshold = parseFloat(formData.yellow_threshold);
    const redThreshold = parseFloat(formData.red_threshold);

    if (!formData.product_name.trim()) {
      toast.error(t('enterProductName'));
      return false;
    }

    if (isNaN(currentStock) || currentStock < 0) {
      toast.error(t('enterValidStock'));
      return false;
    }

    if (isNaN(yellowThreshold) || yellowThreshold < 0) {
      toast.error(t('yellowMustBeGreater'));
      return false;
    }

    if (isNaN(redThreshold) || redThreshold < 0) {
      toast.error(t('redMustBeGreater'));
      return false;
    }

    // Allow 0/0 to disable alerts, otherwise yellow must be > red
    const bothZero = yellowThreshold === 0 && redThreshold === 0;
    if (!bothZero && yellowThreshold <= redThreshold) {
      toast.error(t('yellowMustBeHigher'));
      return false;
    }

    return true;
  };

  const handleAdd = async () => {
    if (!validateForm()) return;

    await onAdd({
      product_name: formData.product_name.trim(),
      unit: formData.unit,
      current_stock: parseFloat(formData.current_stock),
      yellow_threshold: parseFloat(formData.yellow_threshold),
      red_threshold: parseFloat(formData.red_threshold),
      stock_group_id: null,
    });

    resetForm();
    setIsAddDialogOpen(false);
  };


  const handleAddFromCombined = (product: CombinedProduct) => {
    if (product.inventory_id) {
      toast.error(t('productAlreadyExists'));
      return;
    }
    
    setFormData({
      product_name: product.product_name,
      unit: (product.unit === 'kg' || product.unit === 'szt' || product.unit === 'l') 
        ? product.unit 
        : 'szt',
      current_stock: String(product.total_quantity.toFixed(2)),
      yellow_threshold: '',
      red_threshold: '',
    });
    setIsAddDialogOpen(true);
  };

  const handleEditFromCombined = (product: CombinedProduct) => {
    if (!product.inventory_id) return;
    
    const inventoryProduct = products.find(p => p.id === product.inventory_id);
    if (inventoryProduct) {
      handleEdit(inventoryProduct);
    }
  };

  const handleEdit = (product: InventoryProductWithStatus) => {
    setEditingProduct(product);
    setFormData({
      product_name: product.product_name,
      unit: product.unit,
      current_stock: String(product.current_stock),
      yellow_threshold: String(product.yellow_threshold),
      red_threshold: String(product.red_threshold),
    });
  };

  const handleUpdate = async () => {
    if (!editingProduct || !validateForm()) return;

    await onUpdate(editingProduct.id, {
      product_name: formData.product_name.trim(),
      unit: formData.unit,
      current_stock: parseFloat(formData.current_stock),
      yellow_threshold: parseFloat(formData.yellow_threshold),
      red_threshold: parseFloat(formData.red_threshold),
    });

    resetForm();
    setEditingProduct(null);
  };

  const resetSubtractForm = () => {
    setSubtractFormData({
      selectedProductId: '',
      amount: '',
    });
  };

  const resetQuickSubtract = () => {
    setQuickSubtractProduct(null);
    setQuickSubtractAmount('');
  };

  const resetQuickAdd = () => {
    setQuickAddProduct(null);
    setQuickAddAmount('');
  };

  const handleSubtract = async () => {
    const { selectedProductId, amount } = subtractFormData;
    
    if (!selectedProductId) {
      toast.error(t('selectProduct'));
      return;
    }
    
    const amountValue = parseFloat(amount);
    if (isNaN(amountValue) || amountValue <= 0) {
      toast.error(t('enterValidAmount'));
      return;
    }
    
    const product = products.find(p => p.id === selectedProductId);
    if (!product) {
      toast.error(t('productNotFound'));
      return;
    }
    
    const newStock = Math.max(0, product.current_stock - amountValue);
    
    await onUpdate(selectedProductId, {
      current_stock: newStock,
    });
    
    toast.success(`${t('subtracted')} ${amountValue} ${product.unit} "${product.product_name}". ${t('newStock')}: ${newStock} ${product.unit}`);
    resetSubtractForm();
    setIsSubtractDialogOpen(false);
  };

  const handleQuickSubtract = async () => {
    if (!quickSubtractProduct || !quickSubtractProduct.inventory_id) {
      toast.error(t('errorNoProduct'));
      return;
    }
    
    const amountValue = parseFloat(quickSubtractAmount);
    if (isNaN(amountValue) || amountValue <= 0) {
      toast.error(t('enterValidAmount'));
      return;
    }
    
    // Get the current product from products array to have the latest current_stock value
    const inventoryProduct = products.find(p => p.id === quickSubtractProduct.inventory_id);
    if (!inventoryProduct) {
      toast.error(t('productNotFound'));
      return;
    }
    
    // current_stock is a correction value (can be negative)
    // Subtracting means making the correction more negative
    const currentStockCorrection = inventoryProduct.current_stock;
    const newStockCorrection = currentStockCorrection - amountValue;
    
    // Calculate the effective total for display
    const calculatedStock = inventoryProduct.calculated_stock ?? 0;
    const newEffectiveTotal = calculatedStock + newStockCorrection;
    
    console.log('[QuickSubtract] Product:', inventoryProduct.product_name);
    console.log('[QuickSubtract] Amount to subtract:', amountValue);
    console.log('[QuickSubtract] Current stock correction:', currentStockCorrection);
    console.log('[QuickSubtract] New stock correction:', newStockCorrection);
    console.log('[QuickSubtract] Calculated stock from invoices:', calculatedStock);
    console.log('[QuickSubtract] New effective total:', newEffectiveTotal);
    
    const result = await onUpdate(quickSubtractProduct.inventory_id, {
      current_stock: newStockCorrection,
    });
    
    console.log('[QuickSubtract] Update result:', result);
    
    toast.success(`${t('subtracted')} ${amountValue} ${quickSubtractProduct.unit} "${quickSubtractProduct.product_name}". ${t('effectiveStock')}: ${newEffectiveTotal.toFixed(2)} ${quickSubtractProduct.unit}`);
    resetQuickSubtract();
  };

  const handleQuickAdd = async () => {
    if (!quickAddProduct || !quickAddProduct.inventory_id) {
      toast.error(t('errorNoProduct'));
      return;
    }
    
    const amountValue = parseFloat(quickAddAmount);
    if (isNaN(amountValue) || amountValue <= 0) {
      toast.error(t('enterValidAmount'));
      return;
    }
    
    // Get the current product from products array to have the latest current_stock value
    const inventoryProduct = products.find(p => p.id === quickAddProduct.inventory_id);
    if (!inventoryProduct) {
      toast.error(t('productNotFound'));
      return;
    }
    
    // current_stock is a correction value - adding means making it more positive
    const currentStockCorrection = inventoryProduct.current_stock;
    const newStockCorrection = currentStockCorrection + amountValue;
    
    // Calculate the effective total for display
    const calculatedStock = inventoryProduct.calculated_stock ?? 0;
    const newEffectiveTotal = calculatedStock + newStockCorrection;
    
    await onUpdate(quickAddProduct.inventory_id, {
      current_stock: newStockCorrection,
    });
    
    toast.success(`${t('added')} ${amountValue} ${quickAddProduct.unit} "${quickAddProduct.product_name}". ${t('effectiveStock')}: ${newEffectiveTotal.toFixed(2)} ${quickAddProduct.unit}`);
    resetQuickAdd();
  };

  const getStatusBadge = (status: 'red' | 'yellow' | 'ok' | 'none' | undefined | null) => {
    switch (status) {
      case 'red':
        return <Badge variant="destructive">{t('critical')}</Badge>;
      case 'yellow':
        return <Badge className="bg-amber-500 text-white hover:bg-amber-600">{t('low')}</Badge>;
      case 'ok':
        return <Badge variant="secondary" className="bg-green-100 text-green-800">{t('ok')}</Badge>;
      case 'none':
        return <Badge variant="outline" className="text-muted-foreground">{t('unknown')}</Badge>;
      default:
        return <Badge variant="outline" className="text-muted-foreground">{t('unknown')}</Badge>;
    }
  };


  return (
    <div className="space-y-6">
      {/* Combined Inventory Table */}
      <Card className="shadow-elevated">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5" />
                {t('inventory')}
              </CardTitle>
              <CardDescription>
                {t('manageInventoryDesc')}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              {onClearAll && products.length > 0 && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="gap-2 text-destructive border-destructive hover:bg-destructive hover:text-destructive-foreground"
                      disabled={isClearingAll}
                    >
                      <Trash2 className="w-4 h-4" />
                      {t('clearInventory')}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle className="flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-destructive" />
                        {t('clearInventoryConfirm')}
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        {t('clearInventoryDesc')} ({products.length})
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        onClick={async () => {
                          setIsClearingAll(true);
                          try {
                            await onClearAll();
                          } finally {
                            setIsClearingAll(false);
                          }
                        }}
                      >
                        {isClearingAll ? t('deleting') : t('clearAll')}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
              <Button 
                size="sm" 
                variant="outline" 
                className="gap-2"
                onClick={() => setIsGroupDialogOpen(true)}
              >
                <Link2 className="w-4 h-4" />
                {t('groups')}
              </Button>
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-2">
                    <Plus className="w-4 h-4" />
                    {t('addProduct')}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{t('editProduct')}</DialogTitle>
                  </DialogHeader>
                  <ProductForm formData={formData} setFormData={setFormData} t={t} />
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline" onClick={resetForm}>{t('cancel')}</Button>
                    </DialogClose>
                    <Button onClick={handleAdd}>{t('add')}</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Search */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={t('searchProducts')}
              value={invoiceSearchQuery}
              onChange={(e) => setInvoiceSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {loading ? (
            <div className="text-muted-foreground text-sm">{t('loading')}</div>
          ) : combinedProducts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>{t('noProducts')}</p>
              <p className="text-sm">{t('addInvoicesOrProducts')}</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <Search className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>{t('productsNotFound')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('product')}</TableHead>
                    <TableHead className="text-right">{t('totalQuantity')}</TableHead>
                    <TableHead className="text-right">{t('pricePerUnit')}</TableHead>
                    <TableHead>{t('status')}</TableHead>
                    <TableHead className="w-[140px]">{t('actions')}</TableHead>
                    <TableHead>{t('invoiceNumber')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts.map((product) => (
                    <TableRow key={product.key}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <span>{product.product_name}</span>
                          {product.merged_names.length > 0 && (
                            <Badge variant="outline" className="gap-1 text-xs">
                              {product.merged_names.length} {t('linked')}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {/* Show effective stock (invoices + corrections) for inventory products */}
                        {(() => {
                          const productUnit = product.unit || 'szt';
                          
                          // For inventory products, show effective_stock from the products hook
                          if (product.inventory_id) {
                            const invProduct = products.find(p => p.id === product.inventory_id);
                            if (invProduct) {
                              return <span>{invProduct.effective_stock.toFixed(2)} {productUnit}</span>;
                            }
                          }
                          
                          // For non-inventory products (from invoices only), show invoice quantities
                          const displayWeightKg = product.total_weight_kg;
                          const displayPieces = product.total_pieces;
                          
                          if (displayWeightKg !== null && displayPieces !== null) {
                            return <span>{displayWeightKg.toFixed(2)} kg / {Math.round(displayPieces)} szt</span>;
                          } else if (displayWeightKg !== null) {
                            return <span>{displayWeightKg.toFixed(2)} kg</span>;
                          } else if (displayPieces !== null) {
                            return <span>{Math.round(displayPieces)} szt</span>;
                          } else if (product.invoice_count > 0) {
                            return <span>{product.total_quantity.toFixed(2)} {productUnit}</span>;
                          } else {
                            return <span className="text-muted-foreground">—</span>;
                          }
                        })()}
                      </TableCell>
                      <TableCell className="text-right">
                        {product.unit_price !== null ? (
                          <span className="font-medium">{product.unit_price.toFixed(2)} zł</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(product.status)}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {product.inventory_id ? (
                            <>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => {
                                        const alertsDisabled = product.yellow_threshold === 0 && product.red_threshold === 0;
                                        if (alertsDisabled) {
                                          // Enable alerts with default values
                                        onUpdate(product.inventory_id!, { yellow_threshold: 10, red_threshold: 5 });
                                          toast.success(t('alertsEnabled'));
                                        } else {
                                          // Disable alerts
                                          onUpdate(product.inventory_id!, { yellow_threshold: 0, red_threshold: 0 });
                                          toast.success(t('alertsDisabled'));
                                        }
                                      }}
                                    >
                                      {product.yellow_threshold === 0 && product.red_threshold === 0 ? (
                                        <BellOff className="w-4 h-4 text-muted-foreground" />
                                      ) : (
                                        <Bell className="w-4 h-4 text-amber-500" />
                                      )}
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {product.yellow_threshold === 0 && product.red_threshold === 0 
                                      ? t('enableAlerts') 
                                      : t('disableAlerts')}
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => {
                                        setQuickAddProduct(product);
                                        setQuickAddAmount('');
                                      }}
                                    >
                                      <Plus className="w-4 h-4 text-muted-foreground" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>{t('addQuantity')}</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => {
                                        setQuickSubtractProduct(product);
                                        setQuickSubtractAmount('');
                                      }}
                                    >
                                      <Minus className="w-4 h-4 text-muted-foreground" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>{t('subtractQuantity')}</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditFromCombined(product)}
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => onDelete(product.inventory_id!)}
                              >
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1"
                                onClick={() => handleAddFromCombined(product)}
                              >
                                <ArrowRight className="w-3 h-3" />
                                {t('edit')}
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {product.invoice_infos.length > 0 ? (
                          <div className="flex flex-col gap-1 text-xs">
                            {product.invoice_infos.slice(0, 3).map((info, idx) => (
                              <div key={idx} className="flex flex-col">
                                <span className="font-medium">
                                  {info.invoice_number || t('noNumber')}
                                </span>
                                <span className="text-muted-foreground">
                                  {new Date(info.created_at).toLocaleDateString('pl-PL')}
                                </span>
                              </div>
                            ))}
                            {product.invoice_infos.length > 3 && (
                              <span className="text-muted-foreground">
                                +{product.invoice_infos.length - 3} {t('more')}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {/* Sum row */}
              {filteredProducts.length > 0 && (totalFilteredQuantity.totalWeightKg > 0 || totalFilteredQuantity.totalPieces > 0) && (
                <div className="flex justify-end pt-3 pr-4 border-t">
                  <div className="text-sm font-medium text-muted-foreground">
                    {t('sum')}:{' '}
                    {totalFilteredQuantity.totalWeightKg > 0 && (
                      <span className="font-semibold text-foreground">
                        {totalFilteredQuantity.totalWeightKg.toFixed(2)} kg
                      </span>
                    )}
                    {totalFilteredQuantity.totalWeightKg > 0 && totalFilteredQuantity.totalPieces > 0 && (
                      <span className="text-muted-foreground"> / </span>
                    )}
                    {totalFilteredQuantity.totalPieces > 0 && (
                      <span className="font-semibold text-foreground">
                        {Math.round(totalFilteredQuantity.totalPieces)} szt
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Edit Dialog */}
          <Dialog open={!!editingProduct} onOpenChange={(open) => !open && setEditingProduct(null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('editProduct')}</DialogTitle>
              </DialogHeader>
              <ProductForm formData={formData} setFormData={setFormData} t={t} />
              <DialogFooter>
                <Button variant="outline" onClick={() => { resetForm(); setEditingProduct(null); }}>
                  {t('cancel')}
                </Button>
                <Button onClick={handleUpdate}>{t('save')}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Quick Subtract Dialog */}
          <Dialog open={!!quickSubtractProduct} onOpenChange={(open) => !open && resetQuickSubtract()}>
            <DialogContent className="sm:max-w-[400px]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Minus className="w-5 h-5" />
                  {t('subtractFrom')}: {quickSubtractProduct?.product_name}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="p-3 bg-muted rounded-md">
                  <div className="text-sm">
                    <span className="text-muted-foreground">{t('currentStock')}: </span>
                    <span className="font-medium">
                      {(() => {
                        const invProduct = products.find(p => p.id === quickSubtractProduct?.inventory_id);
                        return invProduct ? `${invProduct.effective_stock.toFixed(2)} ${quickSubtractProduct?.unit}` : '—';
                      })()}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="quick-subtract-amount">
                    {t('amountToSubtract')} ({quickSubtractProduct?.unit})
                  </Label>
                  <Input
                    id="quick-subtract-amount"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={quickSubtractAmount}
                    onChange={(e) => setQuickSubtractAmount(e.target.value)}
                    placeholder="np. 2"
                    autoFocus
                  />
                </div>
                {quickSubtractAmount && parseFloat(quickSubtractAmount) > 0 && (
                  <div className="p-3 bg-muted rounded-md text-sm">
                    <strong>{t('newStock')}:</strong>{' '}
                    {(() => {
                      const invProduct = products.find(p => p.id === quickSubtractProduct?.inventory_id);
                      const currentEffective = invProduct?.effective_stock ?? 0;
                      const amount = parseFloat(quickSubtractAmount) || 0;
                      const newStock = Math.max(0, currentEffective - amount);
                      return (
                        <>
                          {currentEffective.toFixed(2)} {quickSubtractProduct?.unit} → <strong>{newStock.toFixed(2)} {quickSubtractProduct?.unit}</strong>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={resetQuickSubtract}>{t('cancel')}</Button>
                <Button 
                  onClick={handleQuickSubtract} 
                  disabled={!quickSubtractAmount || parseFloat(quickSubtractAmount) <= 0}
                >
                  {t('subtract')}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Quick Add Dialog */}
          <Dialog open={!!quickAddProduct} onOpenChange={(open) => !open && resetQuickAdd()}>
            <DialogContent className="sm:max-w-[400px]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Plus className="w-5 h-5" />
                  {t('addTo')}: {quickAddProduct?.product_name}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="p-3 bg-muted rounded-md">
                  <div className="text-sm">
                    <span className="text-muted-foreground">{t('currentStock')}: </span>
                    <span className="font-medium">
                      {(() => {
                        const invProduct = products.find(p => p.id === quickAddProduct?.inventory_id);
                        return invProduct ? `${invProduct.effective_stock.toFixed(2)} ${quickAddProduct?.unit}` : '—';
                      })()}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="quick-add-amount">
                    {t('amountToAdd')} ({quickAddProduct?.unit})
                  </Label>
                  <Input
                    id="quick-add-amount"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={quickAddAmount}
                    onChange={(e) => setQuickAddAmount(e.target.value)}
                    placeholder="np. 5"
                    autoFocus
                  />
                </div>
                {quickAddAmount && parseFloat(quickAddAmount) > 0 && (
                  <div className="p-3 bg-muted rounded-md text-sm">
                    <strong>{t('newStock')}:</strong>{' '}
                    {(() => {
                      const invProduct = products.find(p => p.id === quickAddProduct?.inventory_id);
                      const currentEffective = invProduct?.effective_stock ?? 0;
                      const amount = parseFloat(quickAddAmount) || 0;
                      const newStock = currentEffective + amount;
                      return (
                        <>
                          {currentEffective.toFixed(2)} {quickAddProduct?.unit} → <strong>{newStock.toFixed(2)} {quickAddProduct?.unit}</strong>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={resetQuickAdd}>{t('cancel')}</Button>
                <Button 
                  onClick={handleQuickAdd} 
                  disabled={!quickAddAmount || parseFloat(quickAddAmount) <= 0}
                >
                  {t('add')}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Manual Group Dialog */}
          <ManualGroupDialog
            open={isGroupDialogOpen}
            onOpenChange={setIsGroupDialogOpen}
            inventoryProducts={products}
            invoiceProductNames={aggregatedInvoiceProducts.map(p => p.base_product)}
            aliases={aliases}
            onAddAlias={onAddAlias}
            onDeleteAlias={onDeleteAlias}
          />
        </CardContent>
      </Card>
    </div>
  );
}

interface ProductFormProps {
  formData: {
    product_name: string;
    unit: 'kg' | 'szt' | 'l';
    current_stock: string;
    yellow_threshold: string;
    red_threshold: string;
  };
  setFormData: React.Dispatch<React.SetStateAction<{
    product_name: string;
    unit: 'kg' | 'szt' | 'l';
    current_stock: string;
    yellow_threshold: string;
    red_threshold: string;
  }>>;
  t: (key: any) => string;
}

function ProductForm({ formData, setFormData, t }: ProductFormProps) {
  return (
    <div className="space-y-4 py-4">
      <div className="space-y-2">
        <Label htmlFor="product_name">{t('productName')}</Label>
        <Input
          id="product_name"
          value={formData.product_name}
          onChange={(e) => setFormData((prev) => ({ ...prev, product_name: e.target.value }))}
          placeholder={t('exampleProduct')}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="unit">{t('unit')}</Label>
          <Select
            value={formData.unit}
            onValueChange={(val) => setFormData((prev) => ({ ...prev, unit: val as 'kg' | 'szt' | 'l' }))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNITS.map((u) => (
                <SelectItem key={u.value} value={u.value}>
                  {u.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="current_stock">{t('currentStock')}</Label>
          <Input
            id="current_stock"
            type="number"
            step="0.1"
            min="0"
            value={formData.current_stock}
            onChange={(e) => setFormData((prev) => ({ ...prev, current_stock: e.target.value }))}
            placeholder="0"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="yellow_threshold" className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500" />
            {t('yellowThreshold')}
          </Label>
          <Input
            id="yellow_threshold"
            type="number"
            step="0.1"
            min="0.1"
            value={formData.yellow_threshold}
            onChange={(e) => setFormData((prev) => ({ ...prev, yellow_threshold: e.target.value }))}
            placeholder="10"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="red_threshold" className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500" />
            {t('redThreshold')}
          </Label>
          <Input
            id="red_threshold"
            type="number"
            step="0.1"
            min="0.1"
            value={formData.red_threshold}
            onChange={(e) => setFormData((prev) => ({ ...prev, red_threshold: e.target.value }))}
            placeholder="5"
          />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {t('thresholdHint')}
      </p>
    </div>
  );
}
