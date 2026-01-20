import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

type OnboardingStep = 
  | 'upload'
  | 'add-page'
  | 'extract'
  | 'gross-amount'
  | 'add-document'
  | 'inventory-tab'
  | 'search-product'
  | 'add-usage'
  | 'save-usage'
  | 'complete';

interface OnboardingContextType {
  currentStep: OnboardingStep;
  isActive: boolean;
  nextStep: () => void;
  skipOnboarding: () => void;
  startOnboarding: () => void;
}

const OnboardingContext = createContext<OnboardingContextType | null>(null);

const STEP_ORDER: OnboardingStep[] = [
  'upload',
  'add-page',
  'extract',
  'gross-amount',
  'add-document',
  'inventory-tab',
  'search-product',
  'add-usage',
  'save-usage',
  'complete',
];

const STEP_MESSAGES: Record<OnboardingStep, string> = {
  'upload': '👉 Wybierz zdjęcie dokumentu',
  'add-page': '👉 Dodaj następną stronę',
  'extract': '👉 Odczytaj produkty i ceny',
  'gross-amount': '👉 Sprawdź kwotę brutto',
  'add-document': '👉 Zapisz do miesiąca',
  'inventory-tab': '👉 Sprawdź produkty w magazynie',
  'search-product': '👉 Sprawdź koszt produktu',
  'add-usage': '👉 Wpisz zużycie na personel',
  'save-usage': '👉 Zaktualizuj magazyn i koszt',
  'complete': '',
};

interface OnboardingProviderProps {
  children: ReactNode;
  userId: string | undefined;
}

export function OnboardingProvider({ children, userId }: OnboardingProviderProps) {
  const [currentStep, setCurrentStep] = useState<OnboardingStep>('upload');
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (userId) {
      const onboardingKey = `chefcosts_onboarding_${userId}`;
      const hasCompleted = localStorage.getItem(onboardingKey);
      if (!hasCompleted) {
        setIsActive(true);
        setCurrentStep('upload');
      }
    }
  }, [userId]);

  const nextStep = () => {
    const currentIndex = STEP_ORDER.indexOf(currentStep);
    if (currentIndex < STEP_ORDER.length - 1) {
      setCurrentStep(STEP_ORDER[currentIndex + 1]);
    }
    if (currentIndex === STEP_ORDER.length - 2) {
      completeOnboarding();
    }
  };

  const completeOnboarding = () => {
    if (userId) {
      const onboardingKey = `chefcosts_onboarding_${userId}`;
      localStorage.setItem(onboardingKey, 'true');
      setIsActive(false);
    }
  };

  const skipOnboarding = () => {
    completeOnboarding();
  };

  const startOnboarding = () => {
    setCurrentStep('upload');
    setIsActive(true);
  };

  return (
    <OnboardingContext.Provider value={{ currentStep, isActive, nextStep, skipOnboarding, startOnboarding }}>
      <TooltipProvider delayDuration={0}>
        {children}
      </TooltipProvider>
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within OnboardingProvider');
  }
  return context;
}

interface OnboardingTooltipProps {
  step: OnboardingStep;
  children: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  onInteract?: () => void;
}

export function OnboardingTooltip({ step, children, side = 'bottom', onInteract }: OnboardingTooltipProps) {
  const { currentStep, isActive, nextStep } = useOnboarding();
  const isCurrentStep = isActive && currentStep === step;
  const message = STEP_MESSAGES[step];

  const handleInteraction = () => {
    if (isCurrentStep) {
      nextStep();
    }
    onInteract?.();
  };

  if (!isCurrentStep) {
    return <>{children}</>;
  }

  return (
    <Tooltip open={isCurrentStep}>
      <TooltipTrigger asChild onClick={handleInteraction}>
        <div className={cn(isCurrentStep && 'relative z-50')}>
          {isCurrentStep && (
            <div className="absolute -inset-1 rounded-lg bg-primary/20 animate-pulse pointer-events-none" />
          )}
          {children}
        </div>
      </TooltipTrigger>
      <TooltipContent 
        side={side} 
        className="bg-primary text-primary-foreground font-medium px-3 py-2 text-sm shadow-lg"
        sideOffset={8}
      >
        {message}
      </TooltipContent>
    </Tooltip>
  );
}
