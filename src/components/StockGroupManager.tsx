import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Layers, Plus, Trash2, Edit2, ChevronDown, ChevronRight, Package } from 'lucide-react';
import { StockGroup, StockGroupWithStatus } from '@/hooks/useStockGroups';
import { InventoryProductWithStatus } from '@/hooks/useInventoryProducts';
import { toast } from 'sonner';

interface StockGroupManagerProps {
  groups: StockGroup[];
  products: InventoryProductWithStatus[];
  loading: boolean;
  onAddGroup: (group: Omit<StockGroup, 'id' | 'created_at' | 'updated_at'>) => Promise<StockGroup | null>;
  onUpdateGroup: (id: string, updates: Partial<Omit<StockGroup, 'id' | 'created_at' | 'updated_at'>>) => Promise<StockGroup | null>;
  onDeleteGroup: (id: string) => Promise<void>;
  onAssignProduct: (productId: string, groupId: string | null) => Promise<any>;
  onClearAll?: () => Promise<void>;
}

const UNITS: Array<{ value: 'kg' | 'szt' | 'l'; label: string }> = [
  { value: 'kg', label: 'kg' },
  { value: 'szt', label: 'szt' },
  { value: 'l', label: 'l' },
];

export function StockGroupManager({
  groups,
  products,
  loading,
  onAddGroup,
  onUpdateGroup,
  onDeleteGroup,
  onAssignProduct,
  onClearAll,
}: StockGroupManagerProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<StockGroup | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedProductForAssign, setSelectedProductForAssign] = useState<InventoryProductWithStatus | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    unit: 'kg' as 'kg' | 'szt' | 'l',
    yellow_threshold: '',
    red_threshold: '',
  });

  // Calculate group stats with product totals
  const groupsWithStatus = useMemo((): StockGroupWithStatus[] => {
    return groups.map(group => {
      const groupProducts = products.filter(p => p.stock_group_id === group.id);
      const totalStock = groupProducts.reduce((sum, p) => sum + p.current_stock, 0);
      
      let status: 'red' | 'yellow' | 'ok' = 'ok';
      if (totalStock <= group.red_threshold) {
        status = 'red';
      } else if (totalStock <= group.yellow_threshold) {
        status = 'yellow';
      }

      return {
        ...group,
        total_stock: totalStock,
        status,
        product_count: groupProducts.length,
      };
    });
  }, [groups, products]);

  // Products not assigned to any group
  const unassignedProducts = useMemo(() => {
    return products.filter(p => !p.stock_group_id);
  }, [products]);

  const toggleExpanded = (groupId: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  const resetForm = () => {
    setFormData({
      name: '',
      unit: 'kg',
      yellow_threshold: '',
      red_threshold: '',
    });
  };

  const validateForm = (): boolean => {
    const yellowThreshold = parseFloat(formData.yellow_threshold);
    const redThreshold = parseFloat(formData.red_threshold);

    if (!formData.name.trim()) {
      toast.error('Podaj nazwę grupy');
      return false;
    }

    if (isNaN(yellowThreshold) || yellowThreshold < 0) {
      toast.error('Próg żółty musi być >= 0');
      return false;
    }

    if (isNaN(redThreshold) || redThreshold < 0) {
      toast.error('Próg czerwony musi być >= 0');
      return false;
    }

    // Allow 0/0 to disable alerts, otherwise yellow must be > red
    const bothZero = yellowThreshold === 0 && redThreshold === 0;
    if (!bothZero && yellowThreshold <= redThreshold) {
      toast.error('Próg żółty musi być większy od progu czerwonego (lub oba 0, aby wyłączyć alerty)');
      return false;
    }

    return true;
  };

  const handleAdd = async () => {
    if (!validateForm()) return;

    const result = await onAddGroup({
      name: formData.name.trim(),
      unit: formData.unit,
      yellow_threshold: parseFloat(formData.yellow_threshold),
      red_threshold: parseFloat(formData.red_threshold),
    });

    if (result) {
      resetForm();
      setIsAddDialogOpen(false);
    }
  };

  const handleEdit = (group: StockGroup) => {
    setEditingGroup(group);
    setFormData({
      name: group.name,
      unit: group.unit,
      yellow_threshold: String(group.yellow_threshold),
      red_threshold: String(group.red_threshold),
    });
  };

  const handleUpdate = async () => {
    if (!editingGroup || !validateForm()) return;

    const result = await onUpdateGroup(editingGroup.id, {
      name: formData.name.trim(),
      unit: formData.unit,
      yellow_threshold: parseFloat(formData.yellow_threshold),
      red_threshold: parseFloat(formData.red_threshold),
    });

    if (result) {
      resetForm();
      setEditingGroup(null);
    }
  };

  const handleOpenAssignDialog = (product: InventoryProductWithStatus) => {
    setSelectedProductForAssign(product);
    setAssignDialogOpen(true);
  };

  const handleAssignToGroup = async (groupId: string | null) => {
    if (!selectedProductForAssign) return;

    // Validate unit match
    if (groupId) {
      const targetGroup = groups.find(g => g.id === groupId);
      if (targetGroup && targetGroup.unit !== selectedProductForAssign.unit) {
        toast.error(`Jednostka produktu (${selectedProductForAssign.unit}) nie pasuje do grupy (${targetGroup.unit})`);
        return;
      }
    }

    await onAssignProduct(selectedProductForAssign.id, groupId);
    setAssignDialogOpen(false);
    setSelectedProductForAssign(null);
  };

  const getStatusBadge = (status: 'red' | 'yellow' | 'ok') => {
    switch (status) {
      case 'red':
        return <Badge variant="destructive">Krytyczny</Badge>;
      case 'yellow':
        return <Badge className="bg-yellow-500 hover:bg-yellow-600 text-white">Niski stan</Badge>;
      default:
        return <Badge variant="secondary" className="bg-green-100 text-green-800">OK</Badge>;
    }
  };

  const getProductsForGroup = (groupId: string) => {
    return products.filter(p => p.stock_group_id === groupId);
  };

  // Compatible groups for a product (same unit)
  const getCompatibleGroups = (product: InventoryProductWithStatus) => {
    return groups.filter(g => g.unit === product.unit);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-muted-foreground">
          Ładowanie grup magazynowych...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Add button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Grupy magazynowe</h2>
        </div>
        <div className="flex gap-2">
          {onClearAll && groups.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4 mr-1" />
                  Wyczyść wszystko
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Usunąć wszystkie grupy?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Ta operacja usunie wszystkie grupy magazynowe. Produkty nie zostaną usunięte, ale stracą przypisanie do grup.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Anuluj</AlertDialogCancel>
                  <AlertDialogAction onClick={onClearAll} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    Usuń wszystko
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <Button onClick={() => setIsAddDialogOpen(true)} size="sm">
            <Plus className="h-4 w-4 mr-1" />
            Nowa grupa
          </Button>
        </div>
      </div>

      {/* Groups list */}
      {groupsWithStatus.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <Layers className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Brak grup magazynowych</p>
            <p className="text-sm mt-2">Utwórz grupę, aby łączyć produkty i śledzić łączne stany.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {groupsWithStatus.map(group => {
            const isExpanded = expandedGroups.has(group.id);
            const groupProducts = getProductsForGroup(group.id);

            return (
              <Card key={group.id}>
                <Collapsible open={isExpanded} onOpenChange={() => toggleExpanded(group.id)}>
                  <CollapsibleTrigger asChild>
                    <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors py-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          )}
                          <div>
                            <CardTitle className="text-base font-medium">{group.name}</CardTitle>
                            <p className="text-sm text-muted-foreground">
                              {group.product_count} produkt{group.product_count === 1 ? '' : group.product_count < 5 ? 'y' : 'ów'} • 
                              Suma: {group.total_stock.toFixed(2)} {group.unit}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {getStatusBadge(group.status)}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEdit(group);
                            }}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteGroup(group.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0">
                      {groupProducts.length === 0 ? (
                        <p className="text-sm text-muted-foreground py-4 text-center">
                          Brak produktów w tej grupie. Przypisz produkty z listy poniżej.
                        </p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Produkt</TableHead>
                              <TableHead className="text-right">Stan</TableHead>
                              <TableHead className="text-right">Akcje</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {groupProducts.map(product => (
                              <TableRow key={product.id}>
                                <TableCell>{product.product_name}</TableCell>
                                <TableCell className="text-right">
                                  {product.current_stock.toFixed(2)} {product.unit}
                                </TableCell>
                                <TableCell className="text-right">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleAssignToGroup(null).then(() => onAssignProduct(product.id, null))}
                                  >
                                    Usuń z grupy
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                      <div className="mt-4 pt-4 border-t flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">
                          Progi: 🔴 ≤{group.red_threshold} {group.unit} • 🟡 ≤{group.yellow_threshold} {group.unit}
                        </span>
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
            );
          })}
        </div>
      )}

      {/* Unassigned products section */}
      {unassignedProducts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="h-4 w-4" />
              Produkty bez grupy ({unassignedProducts.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produkt</TableHead>
                  <TableHead>Jednostka</TableHead>
                  <TableHead className="text-right">Stan</TableHead>
                  <TableHead className="text-right">Akcje</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {unassignedProducts.map(product => (
                  <TableRow key={product.id}>
                    <TableCell>{product.product_name}</TableCell>
                    <TableCell>{product.unit}</TableCell>
                    <TableCell className="text-right">
                      {product.current_stock.toFixed(2)} {product.unit}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenAssignDialog(product)}
                        disabled={getCompatibleGroups(product).length === 0}
                      >
                        Przypisz do grupy
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Add/Edit Group Dialog */}
      <Dialog open={isAddDialogOpen || !!editingGroup} onOpenChange={(open) => {
        if (!open) {
          setIsAddDialogOpen(false);
          setEditingGroup(null);
          resetForm();
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingGroup ? 'Edytuj grupę magazynową' : 'Nowa grupa magazynowa'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nazwa grupy</Label>
              <Input
                id="name"
                placeholder="np. Jabłka MAGAZYN"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="unit">Jednostka</Label>
              <Select
                value={formData.unit}
                onValueChange={(value: 'kg' | 'szt' | 'l') => setFormData(prev => ({ ...prev, unit: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UNITS.map(u => (
                    <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="yellow_threshold">Próg żółty</Label>
                <Input
                  id="yellow_threshold"
                  type="number"
                  step="0.01"
                  placeholder="np. 10"
                  value={formData.yellow_threshold}
                  onChange={(e) => setFormData(prev => ({ ...prev, yellow_threshold: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="red_threshold">Próg czerwony</Label>
                <Input
                  id="red_threshold"
                  type="number"
                  step="0.01"
                  placeholder="np. 5"
                  value={formData.red_threshold}
                  onChange={(e) => setFormData(prev => ({ ...prev, red_threshold: e.target.value }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Anuluj</Button>
            </DialogClose>
            <Button onClick={editingGroup ? handleUpdate : handleAdd}>
              {editingGroup ? 'Zapisz' : 'Utwórz'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign to Group Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Przypisz „{selectedProductForAssign?.product_name}" do grupy
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {selectedProductForAssign && getCompatibleGroups(selectedProductForAssign).length === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                Brak grup o jednostce {selectedProductForAssign.unit}. Utwórz nową grupę.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedProductForAssign && getCompatibleGroups(selectedProductForAssign).map(group => (
                  <Button
                    key={group.id}
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => handleAssignToGroup(group.id)}
                  >
                    <Layers className="h-4 w-4 mr-2" />
                    {group.name} ({group.unit})
                  </Button>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Anuluj</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
