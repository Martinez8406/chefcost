import { Info } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface MultiPageNoticeProps {
  pageCount: number;
}

export const MultiPageNotice = ({ pageCount }: MultiPageNoticeProps) => {
  if (pageCount <= 1) return null;

  return (
    <Alert className="bg-primary/5 border-primary/20">
      <Info className="h-4 w-4 text-primary" />
      <AlertDescription className="text-sm">
        Wykryto <strong>{pageCount} stron</strong> dokumentu – potraktowano jako jedną fakturę.
      </AlertDescription>
    </Alert>
  );
};
