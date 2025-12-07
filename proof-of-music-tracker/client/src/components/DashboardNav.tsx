import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { 
  Music, 
  Settings, 
  LogOut, 
  Menu, 
  X,
  BarChart3,
  Zap,
  FileText,
  Plug
} from "lucide-react";
import { Link } from "wouter";

export default function DashboardNav() {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: "Dashboard", icon: BarChart3, href: "/" },
    { label: "Sessions", icon: Music, href: "/sessions" },
    { label: "Integrations", icon: Plug, href: "/integrations" },
    { label: "Certificates", icon: FileText, href: "/certificates" },
    { label: "Settings", icon: Settings, href: "/settings" },
  ];

  return (
    <nav className="bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link href="/">
            <div className="flex items-center gap-2 font-bold text-xl hover:opacity-80 transition-opacity cursor-pointer">
              <Zap className="h-6 w-6 text-blue-400" />
              <span>Proof of Music</span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href}>
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer">
                  <item.icon className="h-4 w-4" />
                  <span className="text-sm">{item.label}</span>
                </div>
              </Link>
            ))}
          </div>

          {/* User Menu */}
          <div className="hidden md:flex items-center gap-4">
            <span className="text-sm text-slate-300">{user?.name}</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={logout}
              className="flex items-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2 hover:bg-slate-700 rounded-lg transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden pb-4 border-t border-slate-700">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href}>
                <div
                  className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <item.icon className="h-4 w-4" />
                  <span className="text-sm">{item.label}</span>
                </div>
              </Link>
            ))}
            <div className="border-t border-slate-700 mt-2 pt-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={logout}
                className="w-full justify-start flex items-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </Button>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
