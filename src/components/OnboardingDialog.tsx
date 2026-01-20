import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Camera, Bot, Calendar, CheckCircle, Lightbulb, ArrowRight, ArrowLeft } from 'lucide-react';

interface OnboardingDialogProps {
  open: boolean;
  onComplete: () => void;
}

const steps = [
  {
    id: 1,
    icon: Camera,
    title: 'Nowa faktura / rachunek',
    instruction: 'Naciśnij „Nowa faktura" i wybierz zdjęcie dokumentu z urządzenia.',
    tip: 'Jeśli dokument ma kilka stron — dodaj wszystkie zdjęcia.',
    buttonText: 'Nowa faktura',
    buttonIcon: '📸',
  },
  {
    id: 2,
    icon: Bot,
    title: 'Wyodrębnij dane z dokumentu',
    instruction: 'Kliknij „Wyodrębnij dane", a aplikacja odczyta produkty i ceny.\n\nNastępnie sprawdź kwotę brutto (w razie potrzeby popraw ręcznie).',
    tip: 'System automatycznie rozpoznaje dostawcę, datę i pozycje z faktury.',
    buttonText: 'Wyodrębnij dane',
    buttonIcon: '✅',
  },
  {
    id: 3,
    icon: Calendar,
    title: 'Dodaj dokument do miesiąca',
    instruction: 'Wybierz miesiąc (np. styczeń) i kliknij „Dodaj dokument".',
    tip: 'Dzięki temu dokument zapisze się w historii i będziesz mógł liczyć koszty za miesiąc.',
    buttonText: 'Dodaj do miesiąca',
    buttonIcon: '💾',
  },
  {
    id: 4,
    icon: CheckCircle,
    title: 'Gotowe! Możesz zaczynać',
    instruction: 'Teraz możesz:\n\n• Przeglądać faktury w zakładce „Dokumenty"\n• Śledzić stany magazynowe w „Magazyn"\n• Sprawdzać alerty cenowe i zapasów',
    tip: 'W każdej chwili możesz wrócić do tego poradnika w ustawieniach.',
    buttonText: 'Rozpocznij pracę',
    buttonIcon: '🚀',
  },
];

export function OnboardingDialog({ open, onComplete }: OnboardingDialogProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const step = steps[currentStep];
  const progress = ((currentStep + 1) / steps.length) * 100;
  const isLastStep = currentStep === steps.length - 1;
  const isFirstStep = currentStep === 0;

  const handleNext = () => {
    if (isLastStep) {
      onComplete();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirstStep) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    onComplete();
  };

  const StepIcon = step.icon;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader className="text-center">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">
              Krok {currentStep + 1} z {steps.length}
            </span>
            {!isLastStep && (
              <Button variant="ghost" size="sm" onClick={handleSkip} className="text-muted-foreground">
                Pomiń
              </Button>
            )}
          </div>
          <Progress value={progress} className="h-2 mb-4" />
          
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <StepIcon className="w-8 h-8 text-primary" />
            </div>
          </div>
          
          <DialogTitle className="text-xl font-semibold">
            {step.title}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <DialogDescription className="text-base text-foreground whitespace-pre-line text-center">
            {step.instruction}
          </DialogDescription>

          <div className="flex items-start gap-3 p-3 bg-accent/50 rounded-lg border border-border">
            <Lightbulb className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground">
              {step.tip}
            </p>
          </div>

          <div className="flex justify-center pt-2">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-muted rounded-lg text-sm font-medium">
              <span>{step.buttonIcon}</span>
              <span>{step.buttonText}</span>
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          {!isFirstStep && (
            <Button variant="outline" onClick={handlePrev} className="flex-1">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Wstecz
            </Button>
          )}
          <Button onClick={handleNext} className={isFirstStep ? 'w-full' : 'flex-1'}>
            {isLastStep ? 'Rozpocznij' : 'Dalej'}
            {!isLastStep && <ArrowRight className="w-4 h-4 ml-2" />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
