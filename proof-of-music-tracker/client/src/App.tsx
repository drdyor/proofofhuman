import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Sessions from "./pages/Sessions";
import SessionDetail from "./pages/SessionDetail";
import Integrations from "./pages/Integrations";
import Certificates from "./pages/Certificates";
// import Settings from "./pages/Settings"; // Temporarily disabled - missing components

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/login"} component={Login} />
      <Route path={"/sessions"} component={Sessions} />
      <Route path={"/sessions/:id"} component={SessionDetail} />
      <Route path={"/integrations"} component={Integrations} />
      <Route path={"/certificates"} component={Certificates} />
      {/* <Route path={"/settings"} component={Settings} /> */}
      {/* Temporarily disabled - missing KeypairSetup and KeypairStatus components */}
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
