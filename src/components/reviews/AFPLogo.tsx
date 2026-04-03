import afpLogo from "@/assets/afp-logo.svg";
import { cn } from "@/lib/utils";

interface AFPLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showSubtitle?: boolean;
  className?: string;
  variant?: "light" | "dark";
}

const sizeClasses = {
  sm: "w-16",
  md: "w-24",
  lg: "w-32",
  xl: "w-40",
};

export function AFPLogo({ 
  size = "md", 
  showSubtitle = true, 
  className,
  variant = "dark"
}: AFPLogoProps) {
  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <img
        src={afpLogo}
        alt="AFP - Referee"
        className={cn(sizeClasses[size], "h-auto object-contain")}
      />
      {showSubtitle && (
        <p className={cn(
          "text-sm font-bold tracking-wider uppercase",
          variant === "dark" ? "text-muted-foreground" : "text-primary-foreground"
        )}>
          AFP - Referee
        </p>
      )}
    </div>
  );
}
