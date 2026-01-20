import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Edit2, Check, X, AlertCircle } from 'lucide-react';
import { OnboardingTooltip } from '@/components/OnboardingTooltip';

interface EditableGrossAmountProps {
  originalValue: number | null;
  editedValue: number | null;
  onSave: (value: number | null) => void;
}

export const EditableGrossAmount = ({
  originalValue,
  editedValue,
  onSave
}: EditableGrossAmountProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempValue, setTempValue] = useState<string>('');

  const currentValue = editedValue ?? originalValue;
  const isModified = editedValue !== null && editedValue !== originalValue;

  useEffect(() => {
    if (isEditing && currentValue !== null) {
      setTempValue(currentValue.toString());
    }
  }, [isEditing, currentValue]);

  const handleSave = () => {
    const numValue = parseFloat(tempValue);
    if (!isNaN(numValue) && numValue >= 0) {
      onSave(numValue);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setTempValue('');
  };

  const handleReset = () => {
    onSave(null);
  };

  return (
    <OnboardingTooltip step="gross-amount" side="top">
      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1">
            <Label className="text-sm text-muted-foreground flex items-center gap-2">
              Kwota brutto
              {isModified && (
                <span className="text-xs text-primary">(zmodyfikowana)</span>
              )}
            </Label>
            
            {isEditing ? (
              <div className="flex items-center gap-2 mt-2">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={tempValue}
                  onChange={(e) => setTempValue(e.target.value)}
                  className="font-mono w-40"
                  autoFocus
                />
                <span className="text-sm text-muted-foreground">PLN</span>
                <Button size="icon" variant="ghost" onClick={handleSave} className="h-8 w-8">
                  <Check className="w-4 h-4 text-green-600" />
                </Button>
                <Button size="icon" variant="ghost" onClick={handleCancel} className="h-8 w-8">
                  <X className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 mt-1">
                <p className="text-2xl font-bold font-mono text-foreground">
                  {currentValue !== null ? `${currentValue.toFixed(2)} PLN` : '—'}
                </p>
                {isModified && originalValue !== null && (
                  <span className="text-sm text-muted-foreground line-through">
                    {originalValue.toFixed(2)} PLN
                  </span>
                )}
              </div>
            )}
          </div>
          
          {!isEditing && (
            <div className="flex items-center gap-2">
              {isModified && (
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={handleReset}
                  className="text-xs"
                >
                  Przywróć
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIsEditing(true)}
                className="gap-2"
              >
                <Edit2 className="w-4 h-4" />
                Popraw
              </Button>
            </div>
          )}
        </div>
        
        {originalValue === null && (
          <div className="flex items-center gap-2 mt-3 text-sm text-warning">
            <AlertCircle className="w-4 h-4" />
            <span>Nie wykryto kwoty brutto - wprowadź ręcznie</span>
          </div>
        )}
        </CardContent>
      </Card>
    </OnboardingTooltip>
  );
};
