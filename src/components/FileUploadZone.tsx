import { useCallback, useState } from 'react';
import { Upload, FileText, X, Plus, Images } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { OnboardingTooltip } from '@/components/OnboardingTooltip';

interface FileUploadZoneProps {
  onFilesSelect: (files: File[]) => void;
  selectedFiles: File[];
  onClear: () => void;
  onRemoveFile: (index: number) => void;
  isProcessing: boolean;
}

export const FileUploadZone = ({ 
  onFilesSelect, 
  selectedFiles, 
  onClear,
  onRemoveFile,
  isProcessing 
}: FileUploadZoneProps) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragIn = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragOut = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files).filter(
      file => file.type === 'application/pdf' || file.type.startsWith('image/')
    );
    if (files.length > 0) {
      onFilesSelect(files);
    }
  }, [onFilesSelect]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      onFilesSelect(files);
    }
    // Reset input value to allow selecting the same files again
    e.target.value = '';
  }, [onFilesSelect]);

  const totalSize = selectedFiles.reduce((acc, file) => acc + file.size, 0);

  if (selectedFiles.length > 0) {
    return (
      <div className="space-y-4 animate-fade-in">
        {/* Header with total info */}
        <div className="flex items-center justify-between bg-card rounded-lg border border-border p-4 shadow-elevated">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <Images className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-foreground">
                {selectedFiles.length} {selectedFiles.length === 1 ? 'plik' : selectedFiles.length < 5 ? 'pliki' : 'plików'}
              </p>
              <p className="text-sm text-muted-foreground">
                Łącznie: {(totalSize / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>
          {!isProcessing && (
            <div className="flex items-center gap-2">
              <OnboardingTooltip step="add-page" side="bottom">
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    multiple
                    onChange={handleFileInput}
                    className="hidden"
                  />
                  <Button variant="outline" size="sm" asChild>
                    <span className="gap-2">
                      <Plus className="w-4 h-4" />
                      Dodaj strony
                    </span>
                  </Button>
                </label>
              </OnboardingTooltip>
              <Button variant="ghost" size="sm" onClick={onClear}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>

        {/* File list */}
        <div className="grid gap-2">
          {selectedFiles.map((file, index) => (
            <div 
              key={`${file.name}-${index}`}
              className="flex items-center gap-3 bg-card/50 rounded-lg border border-border/50 p-3"
            >
              <div className="w-8 h-8 bg-secondary rounded flex items-center justify-center text-xs font-medium text-muted-foreground">
                {index + 1}
              </div>
              <div className="flex-shrink-0 w-8 h-8 bg-primary/10 rounded flex items-center justify-center">
                <FileText className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(file.size / 1024).toFixed(1)} KB
                </p>
              </div>
              {!isProcessing && (
                <button
                  onClick={() => onRemoveFile(index)}
                  className="flex-shrink-0 p-1.5 hover:bg-secondary rounded transition-colors"
                  aria-label="Usuń plik"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              )}
            </div>
          ))}
        </div>

        {isProcessing && (
          <div className="bg-card rounded-lg border border-border p-4">
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full gradient-primary rounded-full animate-pulse-soft" style={{ width: '60%' }} />
            </div>
            <p className="text-sm text-muted-foreground mt-2">Przetwarzanie dokumentu...</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <OnboardingTooltip step="upload" side="bottom">
      <div
        onDragEnter={handleDragIn}
        onDragLeave={handleDragOut}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={cn(
          "relative border-2 border-dashed rounded-xl p-12 text-center transition-all duration-200 cursor-pointer",
          isDragging 
            ? "border-primary bg-primary/5 scale-[1.02]" 
            : "border-border hover:border-primary/50 hover:bg-card"
        )}
      >
        <input
          type="file"
          accept=".pdf,image/*"
          multiple
          onChange={handleFileInput}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <div className="flex flex-col items-center gap-4">
          <div className={cn(
            "w-16 h-16 rounded-2xl flex items-center justify-center transition-colors",
            isDragging ? "bg-primary/20" : "bg-secondary"
          )}>
            <Upload className={cn(
              "w-8 h-8 transition-colors",
              isDragging ? "text-primary" : "text-muted-foreground"
            )} />
          </div>
          <div>
            <p className="font-medium text-foreground">
              Dodaj fakturę lub paragon tutaj
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              lub kliknij, aby przeglądać • PDF, PNG, JPG
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Możesz dodać wiele stron jednego dokumentu
            </p>
          </div>
        </div>
      </div>
    </OnboardingTooltip>
  );
};
