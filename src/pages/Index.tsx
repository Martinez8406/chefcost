import { useState, useCallback } from 'react';
import { FileUploadZone } from '@/components/FileUploadZone';
import { ExtractedDataTable } from '@/components/ExtractedDataTable';
import { JsonViewer } from '@/components/JsonViewer';
import { FoodCostCalculator } from '@/components/FoodCostCalculator';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sparkles, Table, Code } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface ExtractedInvoiceData {
  supplier_name: string | null;
  invoice_date: string | null;
  total_gross: number | null;
  line_items: Array<{
    product_name: string;
    quantity: string;
    unit_price: number | null;
    line_total: number | null;
  }>;
}

const Index = () => {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [extractedData, setExtractedData] = useState<ExtractedInvoiceData | null>(null);

  const handleFilesSelect = useCallback((files: File[]) => {
    setSelectedFiles(prev => [...prev, ...files]);
    setExtractedData(null);
  }, []);

  const handleRemoveFile = useCallback((index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleClear = useCallback(() => {
    setSelectedFiles([]);
    setExtractedData(null);
    setIsProcessing(false);
  }, []);

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        // Remove the data URL prefix to get pure base64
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
      // Convert all files to base64
      const images = await Promise.all(
        selectedFiles.map(async (file) => ({
          base64: await fileToBase64(file),
          mimeType: file.type || 'image/jpeg'
        }))
      );

      // Call the edge function with all images
      const { data, error } = await supabase.functions.invoke('extract-invoice', {
        body: { images }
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
        setExtractedData(data.data);
        toast.success('Dane zostały wyodrębnione!');
      }
    } catch (err) {
      console.error('Error extracting invoice:', err);
      toast.error('Wystąpił błąd podczas przetwarzania');
    } finally {
      setIsProcessing(false);
    }
  }, [selectedFiles]);

  return (
    <div className="min-h-screen bg-background gradient-subtle">
      <Header />
      
      <main className="container max-w-5xl mx-auto px-4 py-8">
        <div className="space-y-8">
          {/* Hero Section */}
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold text-foreground mb-3">
              Wyodrębnij dane z faktur natychmiast
            </h2>
            <p className="text-muted-foreground">
              Prześlij faktury od dostawców i automatycznie wyodrębnij uporządkowane dane. 
              Obsługuje wielostronicowe dokumenty, błędy OCR i mieszane języki.
            </p>
          </div>

          {/* Upload Section */}
          <div className="space-y-4">
            <FileUploadZone
              onFilesSelect={handleFilesSelect}
              selectedFiles={selectedFiles}
              onClear={handleClear}
              onRemoveFile={handleRemoveFile}
              isProcessing={isProcessing}
            />

            {selectedFiles.length > 0 && !extractedData && !isProcessing && (
              <div className="flex justify-center animate-fade-in">
                <Button 
                  size="lg" 
                  onClick={handleExtract}
                  className="gap-2 gradient-primary hover:opacity-90 transition-opacity shadow-elevated"
                >
                  <Sparkles className="w-5 h-5" />
                  Wyodrębnij dane
                </Button>
              </div>
            )}
          </div>

          {/* Results Section */}
          {extractedData && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold text-foreground">Wyodrębnione dane</h3>
                <Button variant="outline" onClick={handleClear}>
                  Przetwórz kolejną
                </Button>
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
                <TabsContent value="table" className="mt-6 space-y-6">
                  <ExtractedDataTable data={extractedData} />
                  <FoodCostCalculator totalGross={extractedData.total_gross} />
                </TabsContent>
                <TabsContent value="json" className="mt-6">
                  <JsonViewer data={extractedData} />
                </TabsContent>
              </Tabs>
            </div>
          )}

          {/* Feature Highlights */}
          {!extractedData && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-8">
              {[
                { title: "Wielostronicowe", desc: "Dodaj wiele zdjęć jednego dokumentu" },
                { title: "Wielojęzyczne", desc: "Obsługuje faktury polskie i angielskie" },
                { title: "Inteligentne parsowanie", desc: "Wyciąga końcową kwotę brutto" },
              ].map((feature, i) => (
                <div 
                  key={i}
                  className="bg-card border border-border rounded-lg p-5 shadow-elevated"
                >
                  <h4 className="font-semibold text-foreground mb-1">{feature.title}</h4>
                  <p className="text-sm text-muted-foreground">{feature.desc}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Index;
