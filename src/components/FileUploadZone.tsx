import { useCallback, useState } from 'react';
import { Upload, FileText, X, Plus, Images } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/hooks/useLanguage';
import { toast } from 'sonner';

interface FileUploadZoneProps {
  onFilesSelect: (files: File[]) => void;
  selectedFiles: File[];
  onClear: () => void;
  onRemoveFile: (index: number) => void;
  isProcessing: boolean;
}

const MAX_FILES = 5;
const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const COMPRESSION_QUALITY = 0.8;
const MAX_DIMENSION = 2048;

const compressImage = (file: File): Promise<File> => {
  return new Promise((resolve) => {
    // If it's a PDF or not an image, return as-is
    if (file.type === 'application/pdf' || !file.type.startsWith('image/')) {
      resolve(file);
      return;
    }

    // If file is already small enough, no need to compress
    if (file.size <= MAX_FILE_SIZE_BYTES) {
      resolve(file);
      return;
    }

    const img = new Image();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    img.onload = () => {
      let { width, height } = img;

      // Scale down if needed
      if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
        const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      canvas.width = width;
      canvas.height = height;
      ctx?.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            const compressedFile = new File([blob], file.name, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          } else {
            resolve(file);
          }
        },
        'image/jpeg',
        COMPRESSION_QUALITY
      );
    };

    img.onerror = () => resolve(file);
    img.src = URL.createObjectURL(file);
  });
};

export const FileUploadZone = ({ 
  onFilesSelect, 
  selectedFiles, 
  onClear,
  onRemoveFile,
  isProcessing 
}: FileUploadZoneProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const { t } = useLanguage();

  const processFiles = useCallback(async (files: File[]) => {
    const remainingSlots = MAX_FILES - selectedFiles.length;
    
    if (remainingSlots <= 0) {
      toast.error(t('maxFilesReached'));
      return;
    }

    // Filter valid files and limit to remaining slots
    const validFiles = files
      .filter(file => file.type === 'application/pdf' || file.type.startsWith('image/'))
      .slice(0, remainingSlots);

    if (validFiles.length === 0) return;

    // Check for oversized PDFs (can't compress)
    const oversizedPdfs = validFiles.filter(
      f => f.type === 'application/pdf' && f.size > MAX_FILE_SIZE_BYTES
    );
    
    if (oversizedPdfs.length > 0) {
      toast.error(`${t('fileTooLarge')}: ${oversizedPdfs.map(f => f.name).join(', ')}`);
    }

    // Filter out oversized PDFs
    const filesToProcess = validFiles.filter(
      f => !(f.type === 'application/pdf' && f.size > MAX_FILE_SIZE_BYTES)
    );

    if (filesToProcess.length === 0) return;

    // Check if any images need compression
    const needsCompression = filesToProcess.some(
      f => f.type.startsWith('image/') && f.size > MAX_FILE_SIZE_BYTES
    );

    if (needsCompression) {
      setIsCompressing(true);
      toast.info(t('compressingImages'));
    }

    try {
      const processedFiles = await Promise.all(
        filesToProcess.map(file => compressImage(file))
      );
      
      // Final check - reject any still too large
      const finalFiles = processedFiles.filter(f => {
        if (f.size > MAX_FILE_SIZE_BYTES) {
          toast.error(`${t('fileTooLarge')}: ${f.name}`);
          return false;
        }
        return true;
      });

      if (finalFiles.length > 0) {
        onFilesSelect(finalFiles);
      }
    } finally {
      setIsCompressing(false);
    }
  }, [selectedFiles.length, onFilesSelect, t]);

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

    const files = Array.from(e.dataTransfer.files);
    processFiles(files);
  }, [processFiles]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    processFiles(files);
    // Reset input value to allow selecting the same files again
    e.target.value = '';
  }, [processFiles]);

  const totalSize = selectedFiles.reduce((acc, file) => acc + file.size, 0);

  const getFilesLabel = (count: number) => {
    if (count === 1) return t('file');
    if (count >= 2 && count <= 4) return t('files234');
    return t('files5plus');
  };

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
                {selectedFiles.length}/{MAX_FILES} {getFilesLabel(selectedFiles.length)}
              </p>
              <p className="text-sm text-muted-foreground">
                {t('total')}: {(totalSize / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
          </div>
          {!isProcessing && !isCompressing && (
            <div className="flex items-center gap-2">
              {selectedFiles.length < MAX_FILES && (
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
                      {t('addPages')}
                    </span>
                  </Button>
                </label>
              )}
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
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
              {!isProcessing && !isCompressing && (
                <button
                  onClick={() => onRemoveFile(index)}
                  className="flex-shrink-0 p-1.5 hover:bg-secondary rounded transition-colors"
                  aria-label={t('removeFile')}
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              )}
            </div>
          ))}
        </div>

        {(isProcessing || isCompressing) && (
          <div className="bg-card rounded-lg border border-border p-4">
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full gradient-primary rounded-full animate-pulse-soft" style={{ width: '60%' }} />
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              {isCompressing ? t('compressingImages') : t('processingDocument')}
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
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
            {t('addInvoiceOrReceipt')}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {t('orClickToBrowse')}
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            {t('addMultiplePages')}
          </p>
        </div>
      </div>
    </div>
  );
};
