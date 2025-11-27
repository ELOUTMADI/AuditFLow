import { ReactNode } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowLeft, RefreshCw } from "lucide-react";

interface AuditeurHeaderProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  rightSlot?: ReactNode;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function AuditeurHeader({
  title,
  subtitle,
  backHref,
  rightSlot,
  onRefresh,
  isRefreshing = false,
}: AuditeurHeaderProps) {
  return (
    <div className="bg-background border-b">
      <div className="container mx-auto px-4 py-5 md:py-6 max-w-4xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {backHref && (
              <Link href={backHref}>
                <Button variant="ghost" size="icon" className="flex-shrink-0" data-testid="button-back" aria-label="Retour">
                  <ArrowLeft className="w-5 h-5" />
                </Button>
              </Link>
            )}
            <div className="min-w-0">
              <h1 className="text-xl md:text-2xl font-semibold text-foreground truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-muted-foreground mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2 flex-shrink-0">
            {rightSlot}
            {onRefresh && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onRefresh}
                disabled={isRefreshing}
                data-testid="button-refresh"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
