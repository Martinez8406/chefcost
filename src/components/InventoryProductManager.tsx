import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Package, Plus, Trash2, Edit2, Search, FileText, ArrowRight, Book, Tag } from 'lucide-react';
import { BaseProduct, BaseProductWithStatus, ProductAlias, normalizeProductName } from '@/hooks/useBaseProducts';
import { InvoiceEntry, LineItem } from '@/types/invoice';
import { ProductMappingModal } from './ProductMappingModal';
import { ProductDictionary } from './ProductDictionary';
import { toast } from 'sonner';

interface AggregatedInvoiceProduct {
  invoice_name: string;
  total_quantity: number;
  unit: string;
  invoice_count: number;
  supplier_name?: string;
}

interface InventoryProductManagerProps {
  products: BaseProductWithStatus[];
  aliases: ProductAlias[];
  loading: boolean;
  invoices: InvoiceEntry[];
  onAdd: (product: Omit<BaseProduct, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  onUpdate: (id: string, updates: Partial<Omit<BaseProduct, 'id' | 'created_at' | 'updated_at'>>) => Promise<any>;
  onDelete: (id: string) => Promise<void>;
  onAddAlias: (baseProductId: string, invoiceName: string, supplierName?: string) => Promise<any>;
  onDeleteAlias: (aliasId: string) => Promise<void>;
  onUpdateAlias: (aliasId: string, newBaseProductId: string) => Promise<void>;
  isInvoiceNameMapped: (invoiceName: string) => boolean;
  findBaseProductByInvoiceName: (invoiceName: string) => BaseProductWithStatus | null;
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
  aliases,
  loading,
  invoices,
  onAdd,
  onUpdate,
  onDelete,
  onAddAlias,
  onDeleteAlias,
  onUpdateAlias,
  isInvoiceNameMapped,
  findBaseProductByInvoiceName,
}: InventoryProductManagerProps) {
  const [activeSubTab, setActiveSubTab] = useState<string>('inventory');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<BaseProductWithStatus | null>(null);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [inventorySearchQuery, setInventorySearchQuery] = useState('');

  // Mapping modal state
  const [mappingModal, setMappingModal] = useState<{
    isOpen: boolean;
    invoiceName: string;
    supplierName?: string;
    suggestedQuantity?: number;
    suggestedUnit?: 'kg' | 'szt' | 'l';
  }>({ isOpen: false, invoiceName: '' });

  // Form state
  const [formData, setFormData] = useState({
    product_name: '',
    unit: 'kg' as 'kg' | 'szt' | 'l',
    current_stock: '',
    yellow_threshold: '',
    red_threshold: '',
  });

  // Aggregate products from all invoices (by invoice_name, not by base_product)
  const aggregatedInvoiceProducts = useMemo(() => {
    const productMap = new Map<string, AggregatedInvoiceProduct>();
    
    invoices.forEach(invoice => {
      const supplierName = invoice.data.supplier_name || undefined;
      
      invoice.data.line_items.forEach(item => {
        const invoiceName = item.product_name;
        if (!invoiceName) return;
        
        const normalizedName = normalizeProductName(invoiceName);
        const parsed = parseQuantity(item.quantity);
        
        if (parsed) {
          let finalUnit = parsed.unit;
          let finalValue = parsed.value;
          
          if (item.package_weight && item.package_weight > 0) {
            finalUnit = 'kg';
            finalValue = parsed.value * item.package_weight;
          }
          
          const existing = productMap.get(normalizedName);
          if (existing) {
            if (existing.unit === finalUnit) {
              existing.total_quantity += finalValue;
              existing.invoice_count += 1;
            }
          } else {
            productMap.set(normalizedName, {
              invoice_name: invoiceName,
              total_quantity: finalValue,
              unit: finalUnit,
              invoice_count: 1,
              supplier_name: supplierName,
            });
          }
        }
      });
    });
    
    return Array.from(productMap.values()).sort((a, b) => 
      a.invoice_name.localeCompare(b.invoice_name, 'pl')
    );
  }, [invoices]);

  // Filter aggregated products by search
  const filteredInvoiceProducts = useMemo(() => {
    if (!invoiceSearchQuery.trim()) return aggregatedInvoiceProducts;
    const query = invoiceSearchQuery.toLowerCase();
    return aggregatedInvoiceProducts.filter(p => 
      p.invoice_name.toLowerCase().includes(query)
    );
  }, [aggregatedInvoiceProducts, invoiceSearchQuery]);

  // Filter inventory products by search
  const filteredInventoryProducts = useMemo(() => {
    if (!inventorySearchQuery.trim()) return products;
    const query = inventorySearchQuery.toLowerCase();
    return products.filter(p => 
      p.product_name.toLowerCase().includes(query) ||
      p.aliases.some(a => a.invoice_name.toLowerCase().includes(query))
    );
  }, [products, inventorySearchQuery]);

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

  const handleAddFromInvoice = (invoiceProduct: AggregatedInvoiceProduct) => {
    // Check if this invoice name is already mapped
    if (isInvoiceNameMapped(invoiceProduct.invoice_name)) {
      const baseProduct = findBaseProductByInvoiceName(invoiceProduct.invoice_name);
      if (baseProduct) {
        toast.info(`"${invoiceProduct.invoice_name}" jest już przypisany do "${baseProduct.product_name}"`);
        return;
      }
    }
    
    // Open mapping modal
    setMappingModal({
      isOpen: true,
      invoiceName: invoiceProduct.invoice_name,
      supplierName: invoiceProduct.supplier_name,
      suggestedQuantity: invoiceProduct.total_quantity,
      suggestedUnit: (invoiceProduct.unit === 'kg' || invoiceProduct.unit === 'szt' || invoiceProduct.unit === 'l') 
        ? invoiceProduct.unit 
        : 'kg',
    });
  };

  const handleMapToExisting = async (baseProductId: string) => {
    await onAddAlias(baseProductId, mappingModal.invoiceName, mappingModal.supplierName);
  };

  const handleCreateNewFromModal = async (product: {
    product_name: string;
    unit: 'kg' | 'szt' | 'l';
    current_stock: number;
    yellow_threshold: number;
    red_threshold: number;
  }) => {
    const newProduct = await onAdd(product);
    if (newProduct && mappingModal.invoiceName !== product.product_name) {
      // Create alias if invoice name differs from product name
      await onAddAlias(newProduct.id, mappingModal.invoiceName, mappingModal.supplierName);
    }
  };

  const handleEdit = (product: BaseProductWithStatus) => {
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

  // Get mapping status for invoice product
  const getMappingStatus = (invoiceName: string) => {
    const baseProduct = findBaseProductByInvoiceName(invoiceName);
    return baseProduct;
  };

  return (
    <div className="space-y-6">
      <Tabs value={activeSubTab} onValueChange={setActiveSubTab} className="w-full">
        <TabsList className="grid w-full max-w-md mx-auto grid-cols-3">
          <TabsTrigger value="inventory" className="gap-2">
            <Package className="w-4 h-4" />
            Magazyn
          </TabsTrigger>
          <TabsTrigger value="invoices" className="gap-2">
            <FileText className="w-4 h-4" />
            Z faktur
          </TabsTrigger>
          <TabsTrigger value="dictionary" className="gap-2">
            <Book className="w-4 h-4" />
            Słownik
          </TabsTrigger>
        </TabsList>

        {/* Inventory Tab */}
        <TabsContent value="inventory" className="mt-6">
          <Card className="shadow-elevated">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="w-5 h-5" />
                    Produkty bazowe
                  </CardTitle>
                  <CardDescription>
                    Zarządzaj stanami magazynowymi i progami alertów
                  </CardDescription>
                </div>
                <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="gap-2">
                      <Plus className="w-4 h-4" />
                      Dodaj produkt
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Dodaj nowy produkt bazowy</DialogTitle>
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
            </CardHeader>
            <CardContent>
              {/* Search for inventory products */}
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Szukaj produktu..."
                  value={inventorySearchQuery}
                  onChange={(e) => setInventorySearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              {loading ? (
                <div className="text-muted-foreground text-sm">Ładowanie...</div>
              ) : products.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Package className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>Brak produktów magazynowych</p>
                  <p className="text-sm">Dodaj produkt ręcznie lub wybierz z listy faktur</p>
                </div>
              ) : filteredInventoryProducts.length === 0 ? (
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
                        <TableHead className="text-right">Stan</TableHead>
                        <TableHead className="text-right">Próg żółty</TableHead>
                        <TableHead className="text-right">Próg czerwony</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[100px]">Akcje</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredInventoryProducts.map((product) => (
                        <TableRow key={product.id}>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium">{product.product_name}</span>
                              {product.aliases.length > 0 && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Tag className="w-3 h-3" />
                                  {product.aliases.length} {product.aliases.length === 1 ? 'alias' : 'aliasów'}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            {product.current_stock} {product.unit}
                          </TableCell>
                          <TableCell className="text-right">
                            {product.yellow_threshold} {product.unit}
                          </TableCell>
                          <TableCell className="text-right">
                            {product.red_threshold} {product.unit}
                          </TableCell>
                          <TableCell>{getStatusBadge(product.status)}</TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEdit(product)}
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => onDelete(product.id)}
                              >
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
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
            </CardContent>
          </Card>
        </TabsContent>

        {/* Invoice Products Tab */}
        <TabsContent value="invoices" className="mt-6">
          <Card className="shadow-elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Produkty z faktur
              </CardTitle>
              <CardDescription>
                Produkty wykryte na fakturach. Przypisz je do produktów bazowych.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Search for invoice products */}
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Szukaj w produktach z faktur..."
                  value={invoiceSearchQuery}
                  onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              {aggregatedInvoiceProducts.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground">
                  <FileText className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <p>Brak produktów z faktur</p>
                  <p className="text-sm">Dodaj faktury, aby zobaczyć produkty</p>
                </div>
              ) : filteredInvoiceProducts.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground">
                  <Search className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <p>Nie znaleziono produktów</p>
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nazwa z faktury</TableHead>
                        <TableHead className="text-right">Łączna ilość</TableHead>
                        <TableHead className="text-right">Faktur</TableHead>
                        <TableHead>Przypisanie</TableHead>
                        <TableHead className="w-[100px]">Akcja</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredInvoiceProducts.map((product, idx) => {
                        const mappedProduct = getMappingStatus(product.invoice_name);
                        return (
                          <TableRow key={idx}>
                            <TableCell className="font-medium">{product.invoice_name}</TableCell>
                            <TableCell className="text-right">
                              {product.total_quantity.toFixed(2)} {product.unit}
                            </TableCell>
                            <TableCell className="text-right">{product.invoice_count}</TableCell>
                            <TableCell>
                              {mappedProduct ? (
                                <Badge variant="secondary" className="text-xs">
                                  → {mappedProduct.product_name}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs text-amber-600">
                                  Nieprzypisany
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {mappedProduct ? (
                                <span className="text-xs text-muted-foreground">Przypisany</span>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1"
                                  onClick={() => handleAddFromInvoice(product)}
                                >
                                  <ArrowRight className="w-3 h-3" />
                                  Przypisz
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Dictionary Tab */}
        <TabsContent value="dictionary" className="mt-6">
          <ProductDictionary
            products={products}
            onAddAlias={onAddAlias}
            onDeleteAlias={onDeleteAlias}
            onUpdateAlias={onUpdateAlias}
          />
        </TabsContent>
      </Tabs>

      {/* Mapping Modal */}
      <ProductMappingModal
        isOpen={mappingModal.isOpen}
        onClose={() => setMappingModal({ isOpen: false, invoiceName: '' })}
        invoiceName={mappingModal.invoiceName}
        supplierName={mappingModal.supplierName}
        suggestedQuantity={mappingModal.suggestedQuantity}
        suggestedUnit={mappingModal.suggestedUnit}
        existingProducts={products}
        onMapToExisting={handleMapToExisting}
        onCreateNew={handleCreateNewFromModal}
      />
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
          onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
          placeholder="np. Banan"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="unit">Jednostka</Label>
          <Select
            value={formData.unit}
            onValueChange={(value: 'kg' | 'szt' | 'l') =>
              setFormData({ ...formData, unit: value })
            }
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
          <Label htmlFor="current_stock">Stan aktualny</Label>
          <Input
            id="current_stock"
            type="number"
            step="0.01"
            min="0"
            value={formData.current_stock}
            onChange={(e) => setFormData({ ...formData, current_stock: e.target.value })}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="yellow_threshold">Próg żółty</Label>
          <Input
            id="yellow_threshold"
            type="number"
            step="0.01"
            min="0"
            value={formData.yellow_threshold}
            onChange={(e) => setFormData({ ...formData, yellow_threshold: e.target.value })}
            placeholder="Ostrzeżenie"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="red_threshold">Próg czerwony</Label>
          <Input
            id="red_threshold"
            type="number"
            step="0.01"
            min="0"
            value={formData.red_threshold}
            onChange={(e) => setFormData({ ...formData, red_threshold: e.target.value })}
            placeholder="Krytyczny"
          />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Próg żółty musi być większy od progu czerwonego. Oba muszą być większe od 0.
      </p>
    </div>
  );
}
