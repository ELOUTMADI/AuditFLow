import { Link, useLocation } from "wouter";
import { Home, ClipboardList, User } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileNav() {
  const [location] = useLocation();

  const navItems = [
    {
      href: "/auditeur",
      icon: Home,
      label: "Accueil",
      testId: "nav-home",
    },
    {
      href: "/auditeur/profile",
      icon: User,
      label: "Profil",
      testId: "nav-profile",
    },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden">
      <div className="flex items-center justify-around h-16 px-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.href || location.startsWith(item.href + "/");
          
          return (
            <Link key={item.href} href={item.href}>
              <button
                className={cn(
                  "flex flex-col items-center justify-center gap-1 px-4 py-2 rounded-lg transition-colors min-w-[4rem]",
                  "hover-elevate active-elevate-2",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground"
                )}
                data-testid={item.testId}
              >
                <Icon className={cn("w-5 h-5", isActive && "text-primary")} />
                <span className={cn("text-xs font-medium", isActive && "text-foreground")}>
                  {item.label}
                </span>
              </button>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
