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
import { Package, Plus, Minus, Trash2, Edit2, AlertCircle, Search, ArrowRight, Link2, Unlink } from 'lucide-react';
import { InventoryProduct, InventoryProductWithStatus } from '@/hooks/useInventoryProducts';
import { ProductAlias } from '@/hooks/useProductAliases';
import { InvoiceEntry } from '@/types/invoice';
import { MergeProductsDialog } from './MergeProductsDialog';
import { ManageAliasesDialog } from './ManageAliasesDialog';
import { toast } from 'sonner';

interface AggregatedInvoiceProduct {
  base_product: string;
  total_quantity: number;
  unit: string;
  invoice_count: number;
  total_weight_kg: number | null;
  total_pieces: number | null;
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
  inventory_id: string | null;
  status: 'red' | 'yellow' | 'ok' | 'none';
  current_stock: number | null;
  yellow_threshold: number | null;
  red_threshold: number | null;
  // Merged product names (aliases)
  merged_names: string[];
  is_alias: boolean;
  alias_of?: string; // Name of the base product this is merged into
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
}: InventoryProductManagerProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isSubtractDialogOpen, setIsSubtractDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<InventoryProductWithStatus | null>(null);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [mergeDialogOpen, setMergeDialogOpen] = useState(false);
  const [productToMerge, setProductToMerge] = useState<CombinedProduct | null>(null);
  const [manageAliasesOpen, setManageAliasesOpen] = useState(false);
  const [aliasesToManage, setAliasesToManage] = useState<{ productName: string; aliases: ProductAlias[] }>({ productName: '', aliases: [] });
  // Form state
  const [formData, setFormData] = useState({
    product_name: '',
    unit: 'kg' as 'kg' | 'szt' | 'l',
    current_stock: '',
    yellow_threshold: '',
    red_threshold: '',
  });
  // Subtract form state
  const [subtractData, setSubtractData] = useState({
    product_id: '',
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
          } else {
            productMap.set(normalizedName, {
              base_product: productName,
              total_quantity: finalValue,
              unit: finalUnit,
              invoice_count: 1,
              total_weight_kg: weightKg,
              total_pieces: pieces,
            });
          }
        }
      });
    });
    
    return Array.from(productMap.values()).sort((a, b) => 
      a.base_product.localeCompare(b.base_product, 'pl')
    );
  }, [invoices]);

  // Build alias lookup: normalized invoice name -> base product id
  const aliasLookup = useMemo(() => {
    const lookup = new Map<string, string>();
    aliases.forEach(alias => {
      lookup.set(alias.normalized_name, alias.base_product_id);
    });
    return lookup;
  }, [aliases]);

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
    const addedNames = new Set<string>();
    const aliasedProducts = new Set<string>(); // Products that are aliases (merged into another)

    // First pass: identify which products are aliases
    aggregatedInvoiceProducts.forEach(invoiceProduct => {
      const normalizedName = invoiceProduct.base_product.toLowerCase().trim();
      const baseProductId = aliasLookup.get(normalizedName);
      if (baseProductId) {
        aliasedProducts.add(normalizedName);
      }
    });

    // Second pass: add all products from invoices with inventory match
    aggregatedInvoiceProducts.forEach(invoiceProduct => {
      const normalizedName = invoiceProduct.base_product.toLowerCase().trim();
      const baseProductId = aliasLookup.get(normalizedName);
      
      // Skip if this product is an alias - it will be merged into its base product
      if (baseProductId) {
        return;
      }

      const inventoryMatch = products.find(p => 
        p.product_name.toLowerCase().trim() === normalizedName
      );

      // Find aliases for this product (if it's in inventory)
      const productAliases = inventoryMatch 
        ? aliases.filter(a => a.base_product_id === inventoryMatch.id)
        : [];
      
      // Calculate merged quantities from aliases
      let mergedWeightKg = invoiceProduct.total_weight_kg;
      let mergedPieces = invoiceProduct.total_pieces;
      let mergedQuantity = invoiceProduct.total_quantity;
      let mergedInvoiceCount = invoiceProduct.invoice_count;
      const mergedNames: string[] = [];

      productAliases.forEach(alias => {
        const aliasInvoiceProduct = aggregatedInvoiceProducts.find(
          p => p.base_product.toLowerCase().trim() === alias.normalized_name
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
        }
      });

      combined.push({
        key: normalizedName,
        product_name: invoiceProduct.base_product,
        total_weight_kg: mergedWeightKg,
        total_pieces: mergedPieces,
        total_quantity: mergedQuantity,
        // Use inventory unit if product is in inventory, otherwise use invoice unit
        unit: inventoryMatch?.unit || invoiceProduct.unit,
        invoice_count: mergedInvoiceCount,
        inventory_id: inventoryMatch?.id || null,
        status: inventoryMatch?.status || 'none',
        current_stock: inventoryMatch?.current_stock ?? null,
        yellow_threshold: inventoryMatch?.yellow_threshold ?? null,
        red_threshold: inventoryMatch?.red_threshold ?? null,
        merged_names: mergedNames,
        is_alias: false,
      });
      addedNames.add(normalizedName);
    });

    // Add inventory products that don't have invoice data
    products.forEach(invProduct => {
      const normalizedName = invProduct.product_name.toLowerCase().trim();
      if (!addedNames.has(normalizedName)) {
        const productAliases = aliases.filter(a => a.base_product_id === invProduct.id);
        const mergedNames = productAliases.map(a => a.invoice_name);

        combined.push({
          key: invProduct.id,
          product_name: invProduct.product_name,
          total_weight_kg: null,
          total_pieces: null,
          total_quantity: 0,
          unit: invProduct.unit,
          invoice_count: 0,
          inventory_id: invProduct.id,
          status: invProduct.status,
          current_stock: invProduct.current_stock,
          yellow_threshold: invProduct.yellow_threshold,
          red_threshold: invProduct.red_threshold,
          merged_names: mergedNames,
          is_alias: false,
        });
      }
    });

    return combined.sort((a, b) => a.product_name.localeCompare(b.product_name, 'pl'));
  }, [aggregatedInvoiceProducts, products, aliases, aliasLookup]);

  // Find similar products for merging (simple word-based matching)
  const findSimilarProducts = (product: CombinedProduct): CombinedProduct[] => {
    const productName = product.product_name.toLowerCase().trim();
    const productWords = productName.split(/\s+/).filter(w => w.length > 2);
    
    return combinedProducts.filter(p => {
      if (p.key === product.key) return false;
      if (p.is_alias) return false;
      
      const otherName = p.product_name.toLowerCase().trim();
      const otherWords = otherName.split(/\s+/).filter(w => w.length > 2);
      
      // Check if there's significant word overlap
      const matchingWords = productWords.filter(word => 
        otherWords.some(otherWord => 
          otherWord.includes(word) || word.includes(otherWord)
        )
      );
      
      return matchingWords.length > 0;
    });
  };

  const handleOpenMergeDialog = (product: CombinedProduct) => {
    setProductToMerge(product);
    setMergeDialogOpen(true);
  };

  const handleMergeProducts = async (sourceProductName: string, targetProductNames: string[]) => {
    // Find or create the base product
    const sourceProduct = combinedProducts.find(p => p.product_name === sourceProductName);
    if (!sourceProduct) return;

    let baseProductId = sourceProduct.inventory_id;
    
    // If source is not in inventory, add it first
    if (!baseProductId) {
      const result = await onAdd({
        product_name: sourceProduct.product_name,
        unit: (sourceProduct.unit === 'kg' || sourceProduct.unit === 'szt' || sourceProduct.unit === 'l') 
          ? sourceProduct.unit 
          : 'kg',
        current_stock: 0,
        yellow_threshold: 10,
        red_threshold: 5,
      });
      if (result) {
        baseProductId = result.id;
      } else {
        return;
      }
    }

    // Add aliases for each target product
    for (const targetName of targetProductNames) {
      await onAddAlias({
        base_product_id: baseProductId,
        invoice_name: targetName,
      });
    }
  };

  // Filter combined products by search
  const filteredProducts = useMemo(() => {
    if (!invoiceSearchQuery.trim()) return combinedProducts;
    const query = invoiceSearchQuery.toLowerCase();
    return combinedProducts.filter(p => 
      p.product_name.toLowerCase().includes(query)
    );
  }, [combinedProducts, invoiceSearchQuery]);

  // Calculate total quantity for filtered products (weight and pieces separately), including current_stock
  const totalFilteredQuantity = useMemo(() => {
    let totalWeightKg = 0;
    let totalPieces = 0;
    
    filteredProducts.forEach(p => {
      const manualStock = p.current_stock ?? 0;
      const productUnit = p.unit || 'szt';
      
      // Add invoice quantities
      if (p.total_weight_kg !== null) {
        totalWeightKg += p.total_weight_kg;
      }
      if (p.total_pieces !== null) {
        totalPieces += p.total_pieces;
      }
      
      // Add manual stock to appropriate field
      if (manualStock > 0) {
        if (productUnit === 'kg' || productUnit === 'l') {
          totalWeightKg += manualStock;
        } else if (productUnit === 'szt') {
          totalPieces += manualStock;
        }
      }
    });
    
    return { totalWeightKg, totalPieces };
  }, [filteredProducts]);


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
      toast.error('Podaj nazwę produktu');
      return false;
    }

    if (isNaN(currentStock) || currentStock < 0) {
      toast.error('Podaj prawidłowy stan magazynowy');
      return false;
    }

    if (isNaN(yellowThreshold) || yellowThreshold <= 0) {
      toast.error('Próg żółty musi być większy od 0');
      return false;
    }

    if (isNaN(redThreshold) || redThreshold <= 0) {
      toast.error('Próg czerwony musi być większy od 0');
      return false;
    }

    if (yellowThreshold <= redThreshold) {
      toast.error('Próg żółty musi być większy od progu czerwonego');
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
    });

    resetForm();
    setIsAddDialogOpen(false);
  };

  const handleSubtract = async () => {
    if (!subtractData.product_id) {
      toast.error('Wybierz produkt');
      return;
    }
    const amount = parseFloat(subtractData.amount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Podaj prawidłową ilość do odjęcia');
      return;
    }

    const product = products.find(p => p.id === subtractData.product_id);
    if (!product) {
      toast.error('Nie znaleziono produktu');
      return;
    }

    const newStock = Math.max(0, product.current_stock - amount);
    await onUpdate(product.id, { current_stock: newStock });

    setSubtractData({ product_id: '', amount: '' });
    setIsSubtractDialogOpen(false);
    toast.success(`Odjęto ${amount} ${product.unit} z "${product.product_name}"`);
  };

  const handleAddFromCombined = (product: CombinedProduct) => {
    if (product.inventory_id) {
      toast.error('Produkt już istnieje w magazynie');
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

  const getStatusBadge = (status: 'red' | 'yellow' | 'ok') => {
    switch (status) {
      case 'red':
        return <Badge variant="destructive">Krytyczny</Badge>;
      case 'yellow':
        return <Badge className="bg-amber-500 text-white hover:bg-amber-600">Niski</Badge>;
      default:
        return <Badge variant="secondary" className="bg-green-100 text-green-800">OK</Badge>;
    }
  };

  const handleManageAliases = (product: CombinedProduct) => {
    if (!product.inventory_id) return;
    
    const productAliases = aliases.filter(a => a.base_product_id === product.inventory_id);
    setAliasesToManage({
      productName: product.product_name,
      aliases: productAliases,
    });
    setManageAliasesOpen(true);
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
                Magazyn
              </CardTitle>
              <CardDescription>
                Zarządzaj stanami magazynowymi i progami alertów
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Dialog open={isSubtractDialogOpen} onOpenChange={setIsSubtractDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline" className="gap-2">
                    <Minus className="w-4 h-4" />
                    Odejmij produkt
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Odejmij ilość produktu</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Produkt</Label>
                      <Select
                        value={subtractData.product_id}
                        onValueChange={(value) => setSubtractData(prev => ({ ...prev, product_id: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Wybierz produkt..." />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map(p => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.product_name} ({p.current_stock} {p.unit})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Ilość do odjęcia</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={subtractData.amount}
                        onChange={(e) => setSubtractData(prev => ({ ...prev, amount: e.target.value }))}
                        placeholder="np. 5"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline" onClick={() => setSubtractData({ product_id: '', amount: '' })}>Anuluj</Button>
                    </DialogClose>
                    <Button onClick={handleSubtract} variant="destructive">Odejmij</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-2">
                    <Plus className="w-4 h-4" />
                    Dodaj produkt
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Dodaj nowy produkt</DialogTitle>
                  </DialogHeader>
                  <ProductForm formData={formData} setFormData={setFormData} />
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline" onClick={resetForm}>Anuluj</Button>
                    </DialogClose>
                    <Button onClick={handleAdd}>Dodaj</Button>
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
              placeholder="Szukaj produktów..."
              value={invoiceSearchQuery}
              onChange={(e) => setInvoiceSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {loading ? (
            <div className="text-muted-foreground text-sm">Ładowanie...</div>
          ) : combinedProducts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>Brak produktów</p>
              <p className="text-sm">Dodaj faktury lub produkty ręcznie</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <Search className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>Nie znaleziono produktów</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produkt</TableHead>
                    <TableHead className="text-right">Łączna ilość</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[140px]">Akcje</TableHead>
                    <TableHead className="text-right">Liczba faktur</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts.map((product) => (
                    <TableRow key={product.key}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <span>{product.product_name}</span>
                          {product.merged_names.length > 0 && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="outline" className="gap-1 text-xs">
                                    <Link2 className="w-3 h-3" />
                                    {product.merged_names.length}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <div className="text-xs">
                                    <div className="font-medium mb-1">Połączone produkty:</div>
                                    {product.merged_names.map((name, i) => (
                                      <div key={i}>• {name}</div>
                                    ))}
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {/* Show both weight and pieces if available, including manual current_stock */}
                        {(() => {
                          const manualStock = product.current_stock ?? 0;
                          const productUnit = product.unit || 'szt';
                          
                          // Add manual stock to the appropriate field
                          let displayWeightKg = product.total_weight_kg;
                          let displayPieces = product.total_pieces;
                          
                          if (manualStock > 0) {
                            if (productUnit === 'kg' || productUnit === 'l') {
                              displayWeightKg = (displayWeightKg || 0) + manualStock;
                            } else if (productUnit === 'szt') {
                              displayPieces = (displayPieces || 0) + manualStock;
                            }
                          }
                          
                          if (displayWeightKg !== null && displayPieces !== null) {
                            return <span>{displayWeightKg.toFixed(2)} kg / {Math.round(displayPieces)} szt</span>;
                          } else if (displayWeightKg !== null) {
                            return <span>{displayWeightKg.toFixed(2)} kg</span>;
                          } else if (displayPieces !== null) {
                            return <span>{Math.round(displayPieces)} szt</span>;
                          } else if (product.invoice_count > 0) {
                            return <span>{product.total_quantity.toFixed(2)} {productUnit}</span>;
                          } else if (manualStock > 0) {
                            return <span>{manualStock} {productUnit}</span>;
                          } else {
                            return <span className="text-muted-foreground">—</span>;
                          }
                        })()}
                      </TableCell>
                      <TableCell>
                        {product.status === 'none' ? (
                          <Badge variant="outline" className="text-muted-foreground">Nie w magazynie</Badge>
                        ) : (
                          getStatusBadge(product.status)
                        )}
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
                                      onClick={() => handleOpenMergeDialog(product)}
                                    >
                                      <Link2 className="w-4 h-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Połącz z podobnymi</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                              {product.merged_names.length > 0 && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => handleManageAliases(product)}
                                      >
                                        <Unlink className="w-4 h-4 text-orange-500" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>Zarządzaj połączeniami ({product.merged_names.length})</TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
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
                              {findSimilarProducts(product).length > 0 && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => handleOpenMergeDialog(product)}
                                      >
                                        <Link2 className="w-4 h-4 text-primary" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>Połącz z podobnymi ({findSimilarProducts(product).length})</TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1"
                                onClick={() => handleAddFromCombined(product)}
                              >
                                <ArrowRight className="w-3 h-3" />
                                Dodaj
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {product.invoice_count > 0 ? (
                          <Badge variant="secondary">{product.invoice_count}</Badge>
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
                    Suma:{' '}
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
                <DialogTitle>Edytuj produkt</DialogTitle>
              </DialogHeader>
              <ProductForm formData={formData} setFormData={setFormData} />
              <DialogFooter>
                <Button variant="outline" onClick={() => { resetForm(); setEditingProduct(null); }}>
                  Anuluj
                </Button>
                <Button onClick={handleUpdate}>Zapisz</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Merge Products Dialog */}
          {productToMerge && (
            <MergeProductsDialog
              open={mergeDialogOpen}
              onOpenChange={setMergeDialogOpen}
              sourceProduct={{
                name: productToMerge.product_name,
                invoice_count: productToMerge.invoice_count,
                total_weight_kg: productToMerge.total_weight_kg,
                total_pieces: productToMerge.total_pieces,
              }}
              similarProducts={findSimilarProducts(productToMerge).map(p => ({
                name: p.product_name,
                invoice_count: p.invoice_count,
                total_weight_kg: p.total_weight_kg,
                total_pieces: p.total_pieces,
              }))}
              baseProductId={productToMerge.inventory_id}
              onMerge={handleMergeProducts}
            />
          )}

          {/* Manage Aliases Dialog */}
          <ManageAliasesDialog
            open={manageAliasesOpen}
            onOpenChange={setManageAliasesOpen}
            productName={aliasesToManage.productName}
            aliases={aliasesToManage.aliases}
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
}

function ProductForm({ formData, setFormData }: ProductFormProps) {
  return (
    <div className="space-y-4 py-4">
      <div className="space-y-2">
        <Label htmlFor="product_name">Nazwa produktu</Label>
        <Input
          id="product_name"
          value={formData.product_name}
          onChange={(e) => setFormData((prev) => ({ ...prev, product_name: e.target.value }))}
          placeholder="np. Jabłka"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="unit">Jednostka</Label>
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
          <Label htmlFor="current_stock">Aktualny stan</Label>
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
            Próg żółty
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
            Próg czerwony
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
        Próg żółty musi być większy od progu czerwonego
      </p>
    </div>
  );
}
