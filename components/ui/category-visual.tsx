import {
    Building2,
    Car,
    Dumbbell,
    Scale,
    ShoppingBag,
    Stethoscope,
    UtensilsCrossed,
    Wrench,
    type LucideIcon,
  } from "lucide-react";
  
  import { cn } from "@/lib/utils";
  
  const CATEGORY_ICON_RULES: Array<{ match: RegExp; icon: LucideIcon }> = [
    { match: /restaurant|food|cafe|coffee|bakery|bar\b/i, icon: UtensilsCrossed },
    { match: /retail|shop|store|boutique/i, icon: ShoppingBag },
    { match: /health|hospital|clinic|dental|dentist|medical/i, icon: Stethoscope },
    { match: /real estate|property|realtor/i, icon: Building2 },
    { match: /fitness|gym|yoga/i, icon: Dumbbell },
    { match: /legal|law|attorney/i, icon: Scale },
    { match: /auto|car\b|mechanic/i, icon: Car },
    { match: /home service|plumb|electric|repair|hvac/i, icon: Wrench },
  ];
  
  function iconForCategory(category: string): LucideIcon {
    const rule = CATEGORY_ICON_RULES.find((r) => r.match.test(category));
    return rule?.icon ?? Building2;
  }
  
  interface CategoryVisualProps {
    category: string;
    className?: string;
    iconClassName?: string;
  }
  
  /**
   * Signature-gradient placeholder shown when a business has no real photo.
   * Keeps a real image (when present) as the primary path — this is the
   * deliberate, on-brand fallback, not a random/unreliable stock photo API.
   */
  export function CategoryVisual({
    category,
    className,
    iconClassName,
  }: CategoryVisualProps) {
    const Icon = iconForCategory(category);
  
    return (
      <div
        className={cn("flex items-center justify-center", className)}
        style={{ background: "var(--gradient-signature)" }}
      >
        <Icon className={cn("text-white/90", iconClassName)} strokeWidth={1.5} />
      </div>
    );
  }