import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Book, Plus, Trash2, Edit2, Link2, Search, Tag } from 'lucide-react';
import { BaseProductWithStatus, ProductAlias } from '@/hooks/useBaseProducts';
import { toast } from 'sonner';

interface ProductDictionaryProps {
  products: BaseProductWithStatus[];
  onAddAlias: (baseProductId: string, invoiceName: string) => Promise<any>;
  onDeleteAlias: (aliasId: string) => Promise<void>;
  onUpdateAlias: (aliasId: string, newBaseProductId: string) => Promise<void>;
}

export function ProductDictionary({
  products,
  onAddAlias,
  onDeleteAlias,
  onUpdateAlias,
}: ProductDictionaryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [addAliasDialogOpen, setAddAliasDialogOpen] = useState(false);
  const [selectedProductForAlias, setSelectedProductForAlias] = useState<BaseProductWithStatus | null>(null);
  const [newAliasName, setNewAliasName] = useState('');
  const [editAliasDialog, setEditAliasDialog] = useState<{
    alias: ProductAlias;
    newBaseProductId: string;
  } | null>(null);

  const filteredProducts = products.filter(p =>
    p.product_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.aliases.some(a => a.invoice_name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleOpenAddAliasDialog = (product: BaseProductWithStatus) => {
    setSelectedProductForAlias(product);
    setNewAliasName('');
    setAddAliasDialogOpen(true);
  };

  const handleAddAlias = async () => {
    if (!selectedProductForAlias || !newAliasName.trim()) {
      toast.error('Podaj nazwę aliasu');
      return;
    }

    await onAddAlias(selectedProductForAlias.id, newAliasName.trim());
    setAddAliasDialogOpen(false);
    setNewAliasName('');
  };

  const handleOpenEditAliasDialog = (alias: ProductAlias) => {
    setEditAliasDialog({
      alias,
      newBaseProductId: alias.base_product_id,
    });
  };

  const handleUpdateAlias = async () => {
    if (!editAliasDialog) return;
    if (editAliasDialog.newBaseProductId === editAliasDialog.alias.base_product_id) {
      setEditAliasDialog(null);
      return;
    }
    await onUpdateAlias(editAliasDialog.alias.id, editAliasDialog.newBaseProductId);
    setEditAliasDialog(null);
  };

  return (
    <Card className="shadow-elevated">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Book className="w-5 h-5" />
          Słownik produktów
        </CardTitle>
        <CardDescription>
          Zarządzaj produktami bazowymi i ich aliasami (nazwami z faktur)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Szukaj produktu lub aliasu..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {products.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Book className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Brak produktów w słowniku</p>
            <p className="text-sm">Produkty pojawią się po dodaniu ich do magazynu</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <Search className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p>Nie znaleziono produktów</p>
          </div>
        ) : (
          <Accordion type="single" collapsible className="w-full">
            {filteredProducts.map((product) => (
              <AccordionItem key={product.id} value={product.id}>
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3">
                    <span className="font-medium">{product.product_name}</span>
                    <Badge variant="secondary">{product.unit}</Badge>
                    <Badge variant="outline" className="text-xs">
                      <Tag className="w-3 h-3 mr-1" />
                      {product.aliases.length} {product.aliases.length === 1 ? 'alias' : 'aliasów'}
                    </Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pt-2">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-muted-foreground">
                        Nazwy z faktur (aliasy)
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1"
                        onClick={() => handleOpenAddAliasDialog(product)}
                      >
                        <Plus className="w-3 h-3" />
                        Dodaj alias
                      </Button>
                    </div>

                    {product.aliases.length === 0 ? (
                      <p className="text-sm text-muted-foreground italic">
                        Brak aliasów
                      </p>
                    ) : (
                      <div className="border rounded-lg">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Nazwa z faktury</TableHead>
                              <TableHead>Dostawca</TableHead>
                              <TableHead className="w-[100px]">Akcje</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {product.aliases.map((alias) => (
                              <TableRow key={alias.id}>
                                <TableCell>{alias.invoice_name}</TableCell>
                                <TableCell className="text-muted-foreground">
                                  {alias.supplier_name || '—'}
                                </TableCell>
                                <TableCell>
                                  <div className="flex gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => handleOpenEditAliasDialog(alias)}
                                      title="Zmień przypisanie"
                                    >
                                      <Link2 className="w-4 h-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => onDeleteAlias(alias.id)}
                                      title="Usuń alias"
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
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}

        {/* Add Alias Dialog */}
        <Dialog open={addAliasDialogOpen} onOpenChange={setAddAliasDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Dodaj alias do {selectedProductForAlias?.product_name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="alias_name">Nazwa z faktury</Label>
                <Input
                  id="alias_name"
                  value={newAliasName}
                  onChange={(e) => setNewAliasName(e.target.value)}
                  placeholder="np. banan luz"
                />
                <p className="text-xs text-muted-foreground">
                  Wpisz nazwę produktu dokładnie tak, jak pojawia się na fakturach
                </p>
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Anuluj</Button>
              </DialogClose>
              <Button onClick={handleAddAlias}>Dodaj</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Alias Dialog */}
        <Dialog open={!!editAliasDialog} onOpenChange={(open) => !open && setEditAliasDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Zmień przypisanie aliasu</DialogTitle>
            </DialogHeader>
            {editAliasDialog && (
              <div className="space-y-4 py-4">
                <p className="text-sm text-muted-foreground">
                  Alias: <strong className="text-foreground">{editAliasDialog.alias.invoice_name}</strong>
                </p>
                <div className="space-y-2">
                  <Label>Przypisz do produktu</Label>
                  <Select
                    value={editAliasDialog.newBaseProductId}
                    onValueChange={(value) =>
                      setEditAliasDialog({ ...editAliasDialog, newBaseProductId: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.product_name} ({p.unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditAliasDialog(null)}>
                Anuluj
              </Button>
              <Button onClick={handleUpdateAlias}>Zapisz</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
