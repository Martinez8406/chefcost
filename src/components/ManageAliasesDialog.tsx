import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Unlink, Trash2 } from 'lucide-react';
import { ProductAlias } from '@/hooks/useProductAliases';

interface ManageAliasesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productName: string;
  aliases: ProductAlias[];
  onDeleteAlias: (aliasId: string) => Promise<void>;
}

export function ManageAliasesDialog({
  open,
  onOpenChange,
  productName,
  aliases,
  onDeleteAlias,
}: ManageAliasesDialogProps) {
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());

  const handleDeleteAlias = async (aliasId: string) => {
    setDeletingIds((prev) => new Set(prev).add(aliasId));
    try {
      await onDeleteAlias(aliasId);
    } finally {
      setDeletingIds((prev) => {
        const newSet = new Set(prev);
        newSet.delete(aliasId);
        return newSet;
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Unlink className="w-5 h-5" />
            Zarządzaj połączeniami
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-3 bg-primary/5 rounded-lg border">
            <div className="text-sm text-muted-foreground mb-1">Produkt główny:</div>
            <div className="font-medium">{productName}</div>
          </div>

          <div>
            <div className="text-sm font-medium mb-2">
              Połączone produkty ({aliases.length}):
            </div>
            
            {aliases.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-4 border rounded-lg">
                Brak połączonych produktów
              </div>
            ) : (
              <ScrollArea className="h-[200px] border rounded-lg p-2">
                <div className="space-y-2">
                  {aliases.map((alias) => (
                    <div
                      key={alias.id}
                      className="flex items-center justify-between p-2 rounded-md bg-muted/50"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{alias.invoice_name}</div>
                        {alias.supplier_name && (
                          <div className="text-xs text-muted-foreground">
                            Dostawca: {alias.supplier_name}
                          </div>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDeleteAlias(alias.id)}
                        disabled={deletingIds.has(alias.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Zamknij</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
