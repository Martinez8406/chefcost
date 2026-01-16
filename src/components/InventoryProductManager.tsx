import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Package, Plus, Trash2, Edit2, AlertCircle } from 'lucide-react';
import { InventoryProduct, InventoryProductWithStatus } from '@/hooks/useInventoryProducts';
import { toast } from 'sonner';

interface InventoryProductManagerProps {
  products: InventoryProductWithStatus[];
  loading: boolean;
  onAdd: (product: Omit<InventoryProduct, 'id' | 'created_at' | 'updated_at'>) => Promise<any>;
  onUpdate: (id: string, updates: Partial<Omit<InventoryProduct, 'id' | 'created_at' | 'updated_at'>>) => Promise<any>;
  onDelete: (id: string) => Promise<void>;
}

const UNITS: Array<{ value: 'kg' | 'szt' | 'l'; label: string }> = [
  { value: 'kg', label: 'kg' },
  { value: 'szt', label: 'szt' },
  { value: 'l', label: 'l' },
];

export function InventoryProductManager({
  products,
  loading,
  onAdd,
  onUpdate,
  onDelete,
}: InventoryProductManagerProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<InventoryProductWithStatus | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    product_name: '',
    unit: 'kg' as 'kg' | 'szt' | 'l',
    current_stock: '',
    yellow_threshold: '',
    red_threshold: '',
  });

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

  return (
    <Card className="shadow-elevated">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Package className="w-5 h-5" />
              Zarządzanie magazynem
            </CardTitle>
            <CardDescription>
              Dodaj produkty i ustaw progi alertów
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
            <p className="text-sm">Dodaj pierwszy produkt, aby rozpocząć śledzenie stanów</p>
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
