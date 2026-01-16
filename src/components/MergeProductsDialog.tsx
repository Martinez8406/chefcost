import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Link2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

interface ProductToMerge {
  name: string;
  invoice_count: number;
  total_weight_kg: number | null;
  total_pieces: number | null;
}

interface MergeProductsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceProduct: ProductToMerge;
  similarProducts: ProductToMerge[];
  baseProductId: string | null;
  onMerge: (sourceProductName: string, targetProductNames: string[]) => Promise<void>;
}

export function MergeProductsDialog({
  open,
  onOpenChange,
  sourceProduct,
  similarProducts,
  baseProductId,
  onMerge,
}: MergeProductsDialogProps) {
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [isMerging, setIsMerging] = useState(false);

  const handleToggleProduct = (productName: string) => {
    setSelectedProducts((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(productName)) {
        newSet.delete(productName);
      } else {
        newSet.add(productName);
      }
      return newSet;
    });
  };

  const handleMerge = async () => {
    if (selectedProducts.size === 0) {
      toast.error('Wybierz produkty do połączenia');
      return;
    }

    setIsMerging(true);
    try {
      await onMerge(sourceProduct.name, Array.from(selectedProducts));
      setSelectedProducts(new Set());
      onOpenChange(false);
      toast.success(`Połączono ${selectedProducts.size} produkt(ów) z "${sourceProduct.name}"`);
    } catch (error) {
      console.error('Error merging products:', error);
      toast.error('Błąd podczas łączenia produktów');
    } finally {
      setIsMerging(false);
    }
  };

  const formatQuantity = (product: ProductToMerge) => {
    if (product.total_weight_kg !== null && product.total_pieces !== null) {
      return `${product.total_weight_kg.toFixed(2)} kg / ${Math.round(product.total_pieces)} szt`;
    } else if (product.total_weight_kg !== null) {
      return `${product.total_weight_kg.toFixed(2)} kg`;
    } else if (product.total_pieces !== null) {
      return `${Math.round(product.total_pieces)} szt`;
    }
    return '—';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="w-5 h-5" />
            Połącz podobne produkty
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Source product */}
          <div className="p-3 bg-primary/5 rounded-lg border">
            <div className="text-sm text-muted-foreground mb-1">Produkt główny:</div>
            <div className="font-medium">{sourceProduct.name}</div>
            <div className="text-sm text-muted-foreground mt-1">
              {formatQuantity(sourceProduct)} • {sourceProduct.invoice_count} faktur
            </div>
          </div>

          <div className="flex items-center justify-center">
            <ArrowRight className="w-4 h-4 text-muted-foreground" />
          </div>

          {/* Similar products to merge */}
          <div>
            <div className="text-sm font-medium mb-2">
              Wybierz produkty do połączenia ({similarProducts.length} podobnych):
            </div>
            
            {similarProducts.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-4">
                Nie znaleziono podobnych produktów
              </div>
            ) : (
              <ScrollArea className="h-[200px] border rounded-lg p-2">
                <div className="space-y-2">
                  {similarProducts.map((product) => (
                    <div
                      key={product.name}
                      className={`flex items-start gap-3 p-2 rounded-md cursor-pointer transition-colors ${
                        selectedProducts.has(product.name) ? 'bg-primary/10' : 'hover:bg-muted'
                      }`}
                      onClick={() => handleToggleProduct(product.name)}
                    >
                      <Checkbox
                        checked={selectedProducts.has(product.name)}
                        onCheckedChange={() => handleToggleProduct(product.name)}
                        className="mt-0.5"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{product.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatQuantity(product)}
                          <Badge variant="secondary" className="ml-2 text-xs">
                            {product.invoice_count} faktur
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Połączone produkty będą traktowane jako jeden produkt w kontroli stanów magazynowych.
          </p>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Anuluj</Button>
          </DialogClose>
          <Button 
            onClick={handleMerge} 
            disabled={selectedProducts.size === 0 || isMerging}
          >
            {isMerging ? 'Łączenie...' : `Połącz (${selectedProducts.size})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
