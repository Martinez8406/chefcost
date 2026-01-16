import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Package, Plus, Trash2, Edit2, AlertCircle, Search, FileText, ArrowRight } from 'lucide-react';
import { InventoryProduct, InventoryProductWithStatus } from '@/hooks/useInventoryProducts';
import { InvoiceEntry, LineItem } from '@/types/invoice';
import { toast } from 'sonner';

interface AggregatedInvoiceProduct {
  base_product: string;
  total_quantity: number;
  unit: string;
  invoice_count: number;
  // Additional info for display: both weight and pieces if available
  total_weight_kg: number | null;
  total_pieces: number | null;
}

interface InventoryProductManagerProps {
  products: InventoryProductWithStatus[];
  loading: boolean;
  invoices: InvoiceEntry[];
  onAdd: (product: Omit<InventoryProduct, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  onUpdate: (id: string, updates: Partial<Omit<InventoryProduct, 'id' | 'created_at' | 'updated_at'>>) => Promise<any>;
  onDelete: (id: string) => Promise<void>;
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
  onAdd,
  onUpdate,
  onDelete,
}: InventoryProductManagerProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<InventoryProductWithStatus | null>(null);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    product_name: '',
    unit: 'kg' as 'kg' | 'szt' | 'l',
    current_stock: '',
    yellow_threshold: '',
    red_threshold: '',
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

  // Filter aggregated products by search
  const filteredInvoiceProducts = useMemo(() => {
    if (!invoiceSearchQuery.trim()) return aggregatedInvoiceProducts;
    const query = invoiceSearchQuery.toLowerCase();
    return aggregatedInvoiceProducts.filter(p => 
      p.base_product.toLowerCase().includes(query)
    );
  }, [aggregatedInvoiceProducts, invoiceSearchQuery]);

  // Calculate total quantity for filtered products (weight and pieces separately)
  const totalFilteredQuantity = useMemo(() => {
    const totals = new Map<string, number>();
    let totalWeightKg = 0;
    let totalPieces = 0;
    
    filteredInvoiceProducts.forEach(p => {
      const current = totals.get(p.unit) || 0;
      totals.set(p.unit, current + p.total_quantity);
      
      // Accumulate weight and pieces
      if (p.total_weight_kg !== null) {
        totalWeightKg += p.total_weight_kg;
      }
      if (p.total_pieces !== null) {
        totalPieces += p.total_pieces;
      }
    });
    
    return { byUnit: totals, totalWeightKg, totalPieces };
  }, [filteredInvoiceProducts]);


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
    // Check if product already exists
    const exists = products.some(p => 
      p.product_name.toLowerCase() === invoiceProduct.base_product.toLowerCase()
    );
    
    if (exists) {
      toast.error('Produkt już istnieje w magazynie');
      return;
    }
    
    setFormData({
      product_name: invoiceProduct.base_product,
      unit: (invoiceProduct.unit === 'kg' || invoiceProduct.unit === 'szt' || invoiceProduct.unit === 'l') 
        ? invoiceProduct.unit 
        : 'szt',
      current_stock: String(invoiceProduct.total_quantity.toFixed(2)),
      yellow_threshold: '',
      red_threshold: '',
    });
    setIsAddDialogOpen(true);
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

  // Check if invoice product is already in inventory
  const isInInventory = (productName: string) => {
    return products.some(p => 
      p.product_name.toLowerCase() === productName.toLowerCase()
    );
  };

  return (
    <div className="space-y-6">
      {/* Products from invoices section */}
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Produkty z faktur
          </CardTitle>
          <CardDescription>
            Produkty automatycznie zagregowane z faktur. Kliknij aby dodać do magazynu.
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
            <div className="max-h-64 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produkt</TableHead>
                    <TableHead className="text-right">Łączna ilość</TableHead>
                    <TableHead className="text-right">Liczba faktur</TableHead>
                    <TableHead className="w-[100px]">Akcja</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoiceProducts.map((product, idx) => {
                    const inInventory = isInInventory(product.base_product);
                    return (
                      <TableRow key={idx}>
                        <TableCell className="font-medium">{product.base_product}</TableCell>
                        <TableCell className="text-right">
                          {/* Show both weight and pieces if available */}
                          {product.total_weight_kg !== null && product.total_pieces !== null ? (
                            <span>
                              {product.total_weight_kg.toFixed(2)} kg / {Math.round(product.total_pieces)} szt
                            </span>
                          ) : (
                            <span>{product.total_quantity.toFixed(2)} {product.unit}</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">{product.invoice_count}</TableCell>
                        <TableCell>
                          {inInventory ? (
                            <Badge variant="secondary" className="text-xs">W magazynie</Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1"
                              onClick={() => handleAddFromInvoice(product)}
                            >
                              <ArrowRight className="w-3 h-3" />
                              Dodaj
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {/* Sum row */}
              {filteredInvoiceProducts.length > 0 && (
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
        </CardContent>
      </Card>

      {/* Inventory products section */}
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
        </CardHeader>
        <CardContent>

          {loading ? (
            <div className="text-muted-foreground text-sm">Ładowanie...</div>
          ) : products.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>Brak produktów magazynowych</p>
              <p className="text-sm">Dodaj produkt ręcznie lub wybierz z listy faktur powyżej</p>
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
                  {products.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium">{product.product_name}</TableCell>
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
