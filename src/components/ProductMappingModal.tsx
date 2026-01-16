import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, Link2, Plus } from 'lucide-react';
import { BaseProductWithStatus } from '@/hooks/useBaseProducts';
import { toast } from 'sonner';

interface ProductMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceName: string;
  supplierName?: string;
  suggestedQuantity?: number;
  suggestedUnit?: 'kg' | 'szt' | 'l';
  existingProducts: BaseProductWithStatus[];
  onMapToExisting: (baseProductId: string) => Promise<void>;
  onCreateNew: (product: {
    product_name: string;
    unit: 'kg' | 'szt' | 'l';
    current_stock: number;
    yellow_threshold: number;
    red_threshold: number;
  }) => Promise<void>;
}

const UNITS: Array<{ value: 'kg' | 'szt' | 'l'; label: string }> = [
  { value: 'kg', label: 'kg' },
  { value: 'szt', label: 'szt' },
  { value: 'l', label: 'l' },
];

export function ProductMappingModal({
  isOpen,
  onClose,
  invoiceName,
  supplierName,
  suggestedQuantity,
  suggestedUnit,
  existingProducts,
  onMapToExisting,
  onCreateNew,
}: ProductMappingModalProps) {
  const [activeTab, setActiveTab] = useState<string>('existing');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New product form
  const [newProduct, setNewProduct] = useState({
    product_name: invoiceName,
    unit: suggestedUnit || 'kg' as 'kg' | 'szt' | 'l',
    current_stock: suggestedQuantity?.toString() || '0',
    yellow_threshold: '',
    red_threshold: '',
  });

  const handleMapToExisting = async () => {
    if (!selectedProductId) {
      toast.error('Wybierz produkt bazowy');
      return;
    }

    setIsSubmitting(true);
    try {
      await onMapToExisting(selectedProductId);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateNew = async () => {
    const yellowThreshold = parseFloat(newProduct.yellow_threshold);
    const redThreshold = parseFloat(newProduct.red_threshold);
    const currentStock = parseFloat(newProduct.current_stock);

    if (!newProduct.product_name.trim()) {
      toast.error('Podaj nazwę produktu');
      return;
    }

    if (isNaN(yellowThreshold) || yellowThreshold <= 0) {
      toast.error('Próg żółty musi być większy od 0');
      return;
    }

    if (isNaN(redThreshold) || redThreshold <= 0) {
      toast.error('Próg czerwony musi być większy od 0');
      return;
    }

    if (yellowThreshold <= redThreshold) {
      toast.error('Próg żółty musi być większy od progu czerwonego');
      return;
    }

    setIsSubmitting(true);
    try {
      await onCreateNew({
        product_name: newProduct.product_name.trim(),
        unit: newProduct.unit,
        current_stock: isNaN(currentStock) ? 0 : currentStock,
        yellow_threshold: yellowThreshold,
        red_threshold: redThreshold,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-500" />
            Nieznana nazwa z faktury
          </DialogTitle>
          <DialogDescription>
            Wykryto produkt: <strong className="text-foreground">"{invoiceName}"</strong>
            {supplierName && <span className="text-muted-foreground"> od {supplierName}</span>}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="existing" className="gap-2">
              <Link2 className="w-4 h-4" />
              Przypisz do istniejącego
            </TabsTrigger>
            <TabsTrigger value="new" className="gap-2">
              <Plus className="w-4 h-4" />
              Utwórz nowy
            </TabsTrigger>
          </TabsList>

          <TabsContent value="existing" className="space-y-4 mt-4">
            {existingProducts.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <p>Brak produktów bazowych</p>
                <p className="text-sm">Utwórz nowy produkt w drugiej zakładce</p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>Wybierz produkt bazowy</Label>
                  <Select value={selectedProductId} onValueChange={setSelectedProductId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Wybierz produkt..." />
                    </SelectTrigger>
                    <SelectContent>
                      {existingProducts.map((product) => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.product_name} ({product.unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <p className="text-sm text-muted-foreground">
                  Po przypisaniu, nazwa "{invoiceName}" będzie automatycznie rozpoznawana jako wybrany produkt.
                </p>
              </>
            )}
          </TabsContent>

          <TabsContent value="new" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="product_name">Nazwa produktu bazowego</Label>
              <Input
                id="product_name"
                value={newProduct.product_name}
                onChange={(e) => setNewProduct({ ...newProduct, product_name: e.target.value })}
                placeholder="np. Banan"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unit">Jednostka</Label>
                <Select
                  value={newProduct.unit}
                  onValueChange={(value: 'kg' | 'szt' | 'l') =>
                    setNewProduct({ ...newProduct, unit: value })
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
                <Label htmlFor="current_stock">Stan początkowy</Label>
                <Input
                  id="current_stock"
                  type="number"
                  step="0.01"
                  min="0"
                  value={newProduct.current_stock}
                  onChange={(e) => setNewProduct({ ...newProduct, current_stock: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="yellow_threshold">Próg żółty (ostrzeżenie)</Label>
                <Input
                  id="yellow_threshold"
                  type="number"
                  step="0.01"
                  min="0"
                  value={newProduct.yellow_threshold}
                  onChange={(e) => setNewProduct({ ...newProduct, yellow_threshold: e.target.value })}
                  placeholder="np. 10"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="red_threshold">Próg czerwony (krytyczny)</Label>
                <Input
                  id="red_threshold"
                  type="number"
                  step="0.01"
                  min="0"
                  value={newProduct.red_threshold}
                  onChange={(e) => setNewProduct({ ...newProduct, red_threshold: e.target.value })}
                  placeholder="np. 5"
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Anuluj
          </Button>
          {activeTab === 'existing' ? (
            <Button
              onClick={handleMapToExisting}
              disabled={isSubmitting || existingProducts.length === 0 || !selectedProductId}
            >
              Przypisz alias
            </Button>
          ) : (
            <Button onClick={handleCreateNew} disabled={isSubmitting}>
              Utwórz i przypisz
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
