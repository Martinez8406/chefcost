import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Search, Link2, X, Package } from 'lucide-react';
import { InventoryProductWithStatus } from '@/hooks/useInventoryProducts';
import { ProductAlias } from '@/hooks/useProductAliases';
import { toast } from 'sonner';
import { useLanguage } from '@/hooks/useLanguage';

interface ManualGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inventoryProducts: InventoryProductWithStatus[];
  invoiceProductNames: string[];
  aliases: ProductAlias[];
  onAddAlias: (alias: { base_product_id: string; invoice_name: string }) => Promise<any>;
  onDeleteAlias: (id: string) => Promise<void>;
}

export function ManualGroupDialog({
  open,
  onOpenChange,
  inventoryProducts,
  invoiceProductNames,
  aliases,
  onAddAlias,
  onDeleteAlias,
}: ManualGroupDialogProps) {
  const { t } = useLanguage();
  const [selectedBaseProduct, setSelectedBaseProduct] = useState<InventoryProductWithStatus | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInvoiceProducts, setSelectedInvoiceProducts] = useState<Set<string>>(new Set());

  // Get current aliases for selected base product
  const currentAliases = useMemo(() => {
    if (!selectedBaseProduct) return [];
    return aliases.filter(a => a.base_product_id === selectedBaseProduct.id);
  }, [selectedBaseProduct, aliases]);

  // Get already aliased product names (to exclude from selection)
  const aliasedNames = useMemo(() => {
    const names = new Set<string>();
    aliases.forEach(a => names.add(a.normalized_name));
    return names;
  }, [aliases]);

  // Filter invoice products that are not already aliased and not matching base product
  const availableInvoiceProducts = useMemo(() => {
    if (!selectedBaseProduct) return [];
    
    const baseNormalized = selectedBaseProduct.product_name.toLowerCase().trim();
    
    return invoiceProductNames
      .filter(name => {
        const normalized = name.toLowerCase().trim();
        // Exclude the base product itself
        if (normalized === baseNormalized) return false;
        // Exclude already aliased products
        if (aliasedNames.has(normalized)) return false;
        return true;
      })
      .filter(name => {
        if (!searchQuery.trim()) return true;
        return name.toLowerCase().includes(searchQuery.toLowerCase());
      })
      .sort((a, b) => a.localeCompare(b, 'pl'));
  }, [selectedBaseProduct, invoiceProductNames, aliasedNames, searchQuery]);

  const handleToggleProduct = (productName: string) => {
    setSelectedInvoiceProducts(prev => {
      const newSet = new Set(prev);
      if (newSet.has(productName)) {
        newSet.delete(productName);
      } else {
        newSet.add(productName);
      }
      return newSet;
    });
  };

  const handleSaveAliases = async () => {
    if (!selectedBaseProduct) return;
    
    try {
      // Add all selected products as aliases
      for (const invoiceName of selectedInvoiceProducts) {
        await onAddAlias({
          base_product_id: selectedBaseProduct.id,
          invoice_name: invoiceName,
        });
      }
      
      toast.success(`${t('productsLinked')}: ${selectedInvoiceProducts.size}`);
      setSelectedInvoiceProducts(new Set());
      setSearchQuery('');
    } catch (error) {
      console.error('Error adding aliases:', error);
      toast.error(t('linkingError'));
    }
  };

  const handleRemoveAlias = async (aliasId: string) => {
    await onDeleteAlias(aliasId);
  };

  const handleClose = () => {
    setSelectedBaseProduct(null);
    setSelectedInvoiceProducts(new Set());
    setSearchQuery('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="w-5 h-5" />
            {t('inventoryGroups')}
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4">
          {/* Left side: Select base product */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">{t('selectBaseProduct')}</Label>
            <ScrollArea className="h-[300px] border rounded-md">
              <div className="p-2 space-y-1">
                {inventoryProducts.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground text-sm">
                    <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    {t('noInventoryProducts')}
                  </div>
                ) : (
                  inventoryProducts.map(product => {
                    const productAliases = aliases.filter(a => a.base_product_id === product.id);
                    const isSelected = selectedBaseProduct?.id === product.id;
                    
                    return (
                      <button
                        key={product.id}
                        onClick={() => {
                          setSelectedBaseProduct(product);
                          setSelectedInvoiceProducts(new Set());
                        }}
                        className={`w-full text-left px-3 py-2 rounded-md transition-colors ${
                          isSelected 
                            ? 'bg-primary text-primary-foreground' 
                            : 'hover:bg-muted'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-sm truncate">
                            {product.product_name}
                          </span>
                          {productAliases.length > 0 && (
                            <Badge 
                              variant={isSelected ? "secondary" : "outline"} 
                              className="ml-2 text-xs"
                            >
                              {productAliases.length}
                            </Badge>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Right side: Select invoice products to merge */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">{t('linkInvoiceProducts')}</Label>
            
            {selectedBaseProduct ? (
              <>
                {/* Current aliases */}
                {currentAliases.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">{t('currentlyLinked')}</span>
                    <div className="flex flex-wrap gap-1">
                      {currentAliases.map(alias => (
                        <Badge 
                          key={alias.id} 
                          variant="secondary"
                          className="gap-1 pr-1"
                        >
                          {alias.invoice_name}
                          <button
                            onClick={() => handleRemoveAlias(alias.id)}
                            className="ml-1 hover:bg-muted rounded-full p-0.5"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder={t('searchInvoiceProducts')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 h-8 text-sm"
                  />
                </div>

                {/* Available products */}
                <ScrollArea className="h-[200px] border rounded-md">
                  <div className="p-2 space-y-1">
                    {availableInvoiceProducts.length === 0 ? (
                      <div className="text-center py-4 text-muted-foreground text-sm">
                        {searchQuery ? t('notFound') : t('noAvailableProducts')}
                      </div>
                    ) : (
                      availableInvoiceProducts.map(name => (
                        <label
                          key={name}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer"
                        >
                          <Checkbox
                            checked={selectedInvoiceProducts.has(name)}
                            onCheckedChange={() => handleToggleProduct(name)}
                          />
                          <span className="text-sm truncate">{name}</span>
                        </label>
                      ))
                    )}
                  </div>
                </ScrollArea>

                {selectedInvoiceProducts.size > 0 && (
                  <Button 
                    size="sm" 
                    onClick={handleSaveAliases}
                    className="w-full"
                  >
                    {t('linkProducts')} ({selectedInvoiceProducts.size})
                  </Button>
                )}
              </>
            ) : (
              <div className="h-[300px] border rounded-md flex items-center justify-center text-muted-foreground text-sm">
                {t('selectBaseProductPrompt')}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" onClick={handleClose}>
              {t('close')}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
