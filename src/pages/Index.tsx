import { useState, useCallback, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileUploadZone } from '@/components/FileUploadZone';
import { ExtractedDataTable } from '@/components/ExtractedDataTable';
import { JsonViewer } from '@/components/JsonViewer';
import { MonthlyInvoiceList } from '@/components/MonthlyInvoiceList';
import { MonthlyFoodCostSummary } from '@/components/MonthlyFoodCostSummary';
import { MultiPageNotice } from '@/components/MultiPageNotice';
import { EditableGrossAmount } from '@/components/EditableGrossAmount';
import { StaffUsageInput } from '@/components/StaffUsageInput';
import { StaffUsageList } from '@/components/StaffUsageList';
import { MonthPicker } from '@/components/MonthPicker';
import { PriceAlerts } from '@/components/PriceAlerts';
import { InventoryAlerts } from '@/components/InventoryAlerts';
import { InventoryProductManager } from '@/components/InventoryProductManager';
import { StockGroupManager } from '@/components/StockGroupManager';
import { Header } from '@/components/Header';
import { OnboardingDialog } from '@/components/OnboardingDialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sparkles, Table, Code, PieChart, FileText, Users, Loader2, AlertTriangle, Package, Layers } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { ExtractedInvoiceData, InvoiceEntry, StaffUsageEntry } from '@/types/invoice';
import { useAuth } from '@/hooks/useAuth';
import { useInvoices } from '@/hooks/useInvoices';
import { useStaffUsages } from '@/hooks/useStaffUsages';
import { useInventoryProducts } from '@/hooks/useInventoryProducts';
import { useProductAliases } from '@/hooks/useProductAliases';
import { useStockGroups } from '@/hooks/useStockGroups';
import { analyzePriceChanges } from '@/lib/priceAlertAnalyzer';
import logo from '@/assets/logo.png';

const Index = () => {
  const navigate = useNavigate();
  const {
    user,
    loading: authLoading
  } = useAuth();

  // Set page title
  useEffect(() => {
    document.title = 'ChefCosts – Panel';
  }, []);

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);
  const {
    invoices,
    loading: invoicesLoading,
    addInvoice,
    updateInvoiceGross,
    deleteInvoice
  } = useInvoices(user?.id);
  const {
    staffUsages,
    loading: staffLoading,
    addStaffUsage,
    deleteStaffUsage
  } = useStaffUsages(user?.id);
  const {
    aliases: productAliases,
    addAlias: addProductAlias,
    deleteAlias: deleteProductAlias
  } = useProductAliases(user?.id);
  const {
    products: inventoryProducts,
    alertProducts: inventoryAlertProducts,
    loading: inventoryLoading,
    addProduct: addInventoryProduct,
    updateProduct: updateInventoryProduct,
    deleteProduct: deleteInventoryProduct,
    assignToGroup: assignProductToGroup,
    clearAll: clearAllInventory,
    hasRedAlert: hasInventoryRedAlert,
    hasYellowAlert: hasInventoryYellowAlert
  } = useInventoryProducts(user?.id, { invoices, aliases: productAliases });
  
  const {
    groups: stockGroups,
    loading: stockGroupsLoading,
    addGroup: addStockGroup,
    updateGroup: updateStockGroup,
    deleteGroup: deleteStockGroup,
    clearAll: clearAllStockGroups,
  } = useStockGroups(user?.id);
  
  // Calculate group alerts
  const groupAlerts = useMemo(() => {
    return stockGroups
      .filter(group => !(group.yellow_threshold === 0 && group.red_threshold === 0)) // Skip disabled alerts
      .map(group => {
        const groupProducts = inventoryProducts.filter(p => p.stock_group_id === group.id);
        const totalStock = groupProducts.reduce((sum, p) => sum + p.current_stock, 0);
        
        let status: 'red' | 'yellow' | 'ok' = 'ok';
        if (totalStock <= group.red_threshold) {
          status = 'red';
        } else if (totalStock <= group.yellow_threshold) {
          status = 'yellow';
        }
        
        return { ...group, total_stock: totalStock, status, product_count: groupProducts.length };
      }).filter(g => g.status !== 'ok');
  }, [stockGroups, inventoryProducts]);
  
  const hasGroupRedAlert = groupAlerts.some(g => g.status === 'red');
  const hasGroupYellowAlert = groupAlerts.some(g => g.status === 'yellow');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentExtractedData, setCurrentExtractedData] = useState<ExtractedInvoiceData | null>(null);
  const [currentPageCount, setCurrentPageCount] = useState(0);

  // Month filter state
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('invoices');
  
  // Onboarding state
  const [showOnboarding, setShowOnboarding] = useState(false);
  
  // Check if user needs onboarding on first login
  useEffect(() => {
    if (user) {
      const onboardingKey = `chefcosts_onboarding_${user.id}`;
      const hasCompletedOnboarding = localStorage.getItem(onboardingKey);
      if (!hasCompletedOnboarding) {
        setShowOnboarding(true);
      }
    }
  }, [user]);
  
  const handleOnboardingComplete = useCallback(() => {
    if (user) {
      const onboardingKey = `chefcosts_onboarding_${user.id}`;
      localStorage.setItem(onboardingKey, 'true');
      setShowOnboarding(false);
      setActiveTab('upload');
      toast.success('Witaj w ChefCosts! Możesz zacząć dodawać faktury.');
    }
  }, [user]);

  // Calculate price alert status for tab highlighting
  const priceAlertResult = useMemo(() => {
    return analyzePriceChanges(invoices, selectedMonth, 5, 3);
  }, [invoices, selectedMonth]);

  // Check if any price alert is a significant increase (red) or decrease (yellow/green)
  const hasPriceRedAlert = priceAlertResult.alerts.some(a => a.percentage_change > 0);

  // Determine tab alert status (including group alerts)
  const alertTabStatus = useMemo(() => {
    if (hasInventoryRedAlert || hasPriceRedAlert || hasGroupRedAlert) return 'red';
    if (hasInventoryYellowAlert || hasGroupYellowAlert) return 'yellow';
    return 'none';
  }, [hasInventoryRedAlert, hasInventoryYellowAlert, hasPriceRedAlert, hasGroupRedAlert, hasGroupYellowAlert]);

  // Filter invoices by selected month
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      const invoiceDate = inv.createdAt;
      return invoiceDate.getMonth() === selectedMonth.getMonth() && invoiceDate.getFullYear() === selectedMonth.getFullYear();
    });
  }, [invoices, selectedMonth]);

  // Filter staff usages by selected month
  const filteredStaffUsages = useMemo(() => {
    return staffUsages.filter(usage => {
      const usageDate = usage.createdAt;
      return usageDate.getMonth() === selectedMonth.getMonth() && usageDate.getFullYear() === selectedMonth.getFullYear();
    });
  }, [staffUsages, selectedMonth]);
  const handleAddStaffUsage = useCallback(async (usage: StaffUsageEntry) => {
    await addStaffUsage({
      product_base: usage.product_base,
      product_variant: usage.product_variant,
      quantity_used: usage.quantity_used,
      quantity_numeric: usage.quantity_numeric,
      unit_price: usage.unit_price,
      total_cost: usage.total_cost,
      cost_purpose: usage.cost_purpose,
      note: usage.note,
      matched_product: usage.matched_product
    });
  }, [addStaffUsage]);
  const handleDeleteStaffUsage = useCallback(async (id: string) => {
    await deleteStaffUsage(id);
  }, [deleteStaffUsage]);
  const handleFilesSelect = useCallback((files: File[]) => {
    setSelectedFiles(prev => [...prev, ...files]);
    setCurrentExtractedData(null);
  }, []);
  const handleRemoveFile = useCallback((index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  }, []);
  const handleClear = useCallback(() => {
    setSelectedFiles([]);
    setCurrentExtractedData(null);
    setCurrentPageCount(0);
    setIsProcessing(false);
  }, []);
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
    });
  };
  const handleExtract = useCallback(async () => {
    if (selectedFiles.length === 0) return;
    setIsProcessing(true);
    try {
      const images = await Promise.all(selectedFiles.map(async file => ({
        base64: await fileToBase64(file),
        mimeType: file.type || 'image/jpeg'
      })));
      const {
        data,
        error
      } = await supabase.functions.invoke('extract-invoice', {
        body: {
          images
        }
      });
      if (error) {
        console.error('Edge function error:', error);
        toast.error('Błąd podczas przetwarzania dokumentu');
        return;
      }
      if (data?.error) {
        console.error('API error:', data.error);
        toast.error(data.error);
        return;
      }
      if (data?.data) {
        const extractedData = data.data as ExtractedInvoiceData;
        setCurrentExtractedData(extractedData);
        setCurrentPageCount(selectedFiles.length);
        toast.success('Dane zostały wyodrębnione!');
      }
    } catch (err) {
      console.error('Error extracting invoice:', err);
      toast.error('Wystąpił błąd podczas przetwarzania');
    } finally {
      setIsProcessing(false);
    }
  }, [selectedFiles]);
  const handleAddToMonth = useCallback(async () => {
    if (!currentExtractedData) return;
    const newInvoice = await addInvoice(currentExtractedData, currentPageCount);
    if (newInvoice) {
      setSelectedInvoiceId(newInvoice.id);
      setActiveTab('invoices');
      handleClear();
      toast.success('Faktura dodana do listy');
    }
  }, [currentExtractedData, currentPageCount, handleClear, addInvoice]);
  const handleSelectInvoice = useCallback((invoice: InvoiceEntry) => {
    setSelectedInvoiceId(invoice.id);
  }, []);
  const handleDeleteInvoice = useCallback(async (id: string) => {
    await deleteInvoice(id);
    if (selectedInvoiceId === id) {
      setSelectedInvoiceId(null);
    }
  }, [selectedInvoiceId, deleteInvoice]);
  const handleUpdateGrossAmount = useCallback(async (invoiceId: string, newValue: number | null) => {
    await updateInvoiceGross(invoiceId, newValue);
  }, [updateInvoiceGross]);
  const selectedInvoice = invoices.find(inv => inv.id === selectedInvoiceId);

  // Show loading while checking auth
  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>;
  }

  // Don't render if not authenticated
  if (!user) {
    return null;
  }
  const isDataLoading = invoicesLoading || staffLoading || inventoryLoading;

  // Alert tab styling based on priority
  const getAlertTabClassName = () => {
    const baseClass = "gap-2";
    if (alertTabStatus === 'red') {
      return `${baseClass} data-[state=inactive]:text-red-600 data-[state=inactive]:bg-red-50 dark:data-[state=inactive]:bg-red-950/30`;
    }
    if (alertTabStatus === 'yellow') {
      return `${baseClass} data-[state=inactive]:text-amber-600 data-[state=inactive]:bg-amber-50 dark:data-[state=inactive]:bg-amber-950/30`;
    }
    return baseClass;
  };
  return <>
    <OnboardingDialog open={showOnboarding} onComplete={handleOnboardingComplete} />
    <div className="min-h-screen bg-background gradient-subtle">
      <Header />
      
      <main className="container max-w-6xl mx-auto px-4 py-8">
        <div className="space-y-8">
          {/* Hero Section */}
          <div className="text-center max-w-2xl mx-auto">
            <img src={logo} alt="ChefCost" className="h-24 sm:h-[7.8rem] w-auto mx-auto mb-4" />
            <p className="text-muted-foreground">
              Prześlij faktury od dostawców i automatycznie wyodrębnij uporządkowane dane. 
              Oblicz Food Cost za dany miesiąc.
            </p>
          </div>

          {/* Month Picker */}
          <div className="flex justify-center mb-4">
            <MonthPicker selectedMonth={selectedMonth} onMonthChange={setSelectedMonth} />
          </div>

          {/* Main Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="flex flex-wrap justify-center gap-1 h-auto p-2 max-w-4xl mx-auto md:grid md:grid-cols-7">
              <TabsTrigger value="upload" className="gap-1.5 text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">
                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="whitespace-nowrap">Nowa faktura</span>
              </TabsTrigger>
              <TabsTrigger value="invoices" className="gap-1.5 text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">
                <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="whitespace-nowrap">Lista ({filteredInvoices.length})</span>
              </TabsTrigger>
              <TabsTrigger value="staff" className="gap-1.5 text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="whitespace-nowrap">Personel</span>
              </TabsTrigger>
              <TabsTrigger value="foodcost" className="gap-1.5 text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">
                <PieChart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="whitespace-nowrap">Food Cost</span>
              </TabsTrigger>
              <TabsTrigger value="alerts" className={`gap-1.5 text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2 ${alertTabStatus === 'red' ? 'data-[state=inactive]:text-red-600 data-[state=inactive]:bg-red-50 dark:data-[state=inactive]:bg-red-950/30' : alertTabStatus === 'yellow' ? 'data-[state=inactive]:text-amber-600 data-[state=inactive]:bg-amber-50 dark:data-[state=inactive]:bg-amber-950/30' : ''}`}>
                <AlertTriangle className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${alertTabStatus === 'red' ? 'text-red-600' : alertTabStatus === 'yellow' ? 'text-amber-500' : ''}`} />
                <span className="whitespace-nowrap">Alerty</span>
                {alertTabStatus !== 'none' && <span className={`ml-1 w-2 h-2 rounded-full ${alertTabStatus === 'red' ? 'bg-red-500' : 'bg-amber-500'}`} />}
              </TabsTrigger>
              <TabsTrigger value="inventory" className="gap-1.5 text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">
                <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="whitespace-nowrap">Magazyn</span>
              </TabsTrigger>
              <TabsTrigger value="groups" className="gap-1.5 text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2">
                <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="whitespace-nowrap">Grupy</span>
              </TabsTrigger>
            </TabsList>

            {/* Upload Tab */}
            <TabsContent value="upload" className="mt-6 space-y-6">
              <FileUploadZone onFilesSelect={handleFilesSelect} selectedFiles={selectedFiles} onClear={handleClear} onRemoveFile={handleRemoveFile} isProcessing={isProcessing} />

              {selectedFiles.length > 0 && !currentExtractedData && !isProcessing && <div className="flex justify-center animate-fade-in">
                  <Button size="lg" onClick={handleExtract} className="gap-2 gradient-primary hover:opacity-90 transition-opacity shadow-elevated">
                    <Sparkles className="w-5 h-5" />
                    Wyodrębnij dane
                  </Button>
                </div>}

              {/* Extraction Results */}
              {currentExtractedData && <div className="space-y-6 animate-slide-up">
                  <MultiPageNotice pageCount={currentPageCount} />
                  
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-semibold text-foreground">Wyodrębnione dane</h3>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={handleClear}>
                        Anuluj
                      </Button>
                      <Button onClick={handleAddToMonth} className="gap-2 gradient-primary">
                        <FileText className="w-4 h-4" />
                        Dodaj do miesiąca
                      </Button>
                    </div>
                  </div>

                  <Tabs defaultValue="table" className="w-full">
                    <TabsList className="grid w-full max-w-xs grid-cols-2">
                      <TabsTrigger value="table" className="gap-2">
                        <Table className="w-4 h-4" />
                        Tabela
                      </TabsTrigger>
                      <TabsTrigger value="json" className="gap-2">
                        <Code className="w-4 h-4" />
                        JSON
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="table" className="mt-6">
                      <ExtractedDataTable data={currentExtractedData} />
                    </TabsContent>
                    <TabsContent value="json" className="mt-6">
                      <JsonViewer data={currentExtractedData} />
                    </TabsContent>
                  </Tabs>
                </div>}

              {/* Feature Highlights */}
              {!currentExtractedData && selectedFiles.length === 0 && <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-8">
                  {[{
                title: "Wielostronicowe",
                desc: "Dodaj wiele zdjęć jednego dokumentu"
              }, {
                title: "Wielojęzyczne",
                desc: "Obsługuje faktury polskie i angielskie"
              }, {
                title: "Inteligentne parsowanie",
                desc: "Wyciąga końcową kwotę brutto"
              }].map((feature, i) => <div key={i} className="bg-card border border-border rounded-lg p-5 shadow-elevated">
                      <h4 className="font-semibold text-foreground mb-1">{feature.title}</h4>
                      <p className="text-sm text-muted-foreground">{feature.desc}</p>
                    </div>)}
                </div>}
            </TabsContent>

            <TabsContent value="invoices" className="mt-6">
              {isDataLoading ? <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div> : <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <MonthlyInvoiceList invoices={filteredInvoices} onSelectInvoice={handleSelectInvoice} onDeleteInvoice={handleDeleteInvoice} selectedInvoiceId={selectedInvoiceId} />
                  
                  {selectedInvoice && <div className="space-y-4">
                      <h3 className="text-lg font-semibold text-foreground">
                        Szczegóły faktury
                      </h3>
                      
                      <MultiPageNotice pageCount={selectedInvoice.pageCount} />
                      
                      <EditableGrossAmount originalValue={selectedInvoice.data.total_gross} editedValue={selectedInvoice.editedTotalGross} onSave={value => handleUpdateGrossAmount(selectedInvoice.id, value)} />
                      
                      <ExtractedDataTable data={{
                  ...selectedInvoice.data,
                  total_gross: selectedInvoice.editedTotalGross ?? selectedInvoice.data.total_gross
                }} />
                    </div>}
                  
                  {!selectedInvoice && filteredInvoices.length > 0 && <div className="flex items-center justify-center bg-secondary/20 rounded-lg p-12">
                      <p className="text-muted-foreground">
                        Wybierz fakturę z listy, aby zobaczyć szczegóły
                      </p>
                    </div>}
                </div>}
            </TabsContent>

            <TabsContent value="staff" className="mt-6">
              {isDataLoading ? <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div> : <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <StaffUsageInput onAddUsage={handleAddStaffUsage} invoiceLineItems={filteredInvoices.flatMap(inv => inv.data.line_items)} />
                  <StaffUsageList usages={filteredStaffUsages} onDeleteUsage={handleDeleteStaffUsage} />
                </div>}
            </TabsContent>

            <TabsContent value="foodcost" className="mt-6">
              <div className="max-w-xl mx-auto">
                <MonthlyFoodCostSummary invoices={filteredInvoices} staffUsages={filteredStaffUsages} selectedMonth={selectedMonth} />
              </div>
            </TabsContent>

            <TabsContent value="alerts" className="mt-6">
              <div className="max-w-2xl mx-auto space-y-6">
                <PriceAlerts invoices={invoices} selectedMonth={selectedMonth} />
                <InventoryAlerts alertProducts={inventoryAlertProducts} groupAlerts={groupAlerts} loading={inventoryLoading} />
              </div>
            </TabsContent>

            <TabsContent value="inventory" className="mt-6">
              <div className="max-w-3xl mx-auto">
                <InventoryProductManager 
                  products={inventoryProducts} 
                  loading={inventoryLoading} 
                  invoices={invoices} 
                  aliases={productAliases} 
                  onAdd={addInventoryProduct} 
                  onUpdate={updateInventoryProduct} 
                  onDelete={deleteInventoryProduct} 
                  onAddAlias={addProductAlias} 
                  onDeleteAlias={deleteProductAlias}
                  onClearAll={clearAllInventory}
                />
              </div>
            </TabsContent>
            
            <TabsContent value="groups" className="mt-6">
              <div className="max-w-3xl mx-auto">
                <StockGroupManager
                  groups={stockGroups}
                  products={inventoryProducts}
                  loading={stockGroupsLoading}
                  onAddGroup={addStockGroup}
                  onUpdateGroup={updateStockGroup}
                  onDeleteGroup={deleteStockGroup}
                  onAssignProduct={assignProductToGroup}
                  onClearAll={clearAllStockGroups}
                />
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  </>;
};
export default Index;