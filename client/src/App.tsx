import { Route, Switch } from "wouter";
import Protected from "./_core/Protected";
import { AppShell } from "@/components/app-shell";
import { ThemeProvider } from "@/components/theme";
import { ToastProvider } from "@/components/toast";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import Overview from "./pages/Overview";
import CalendarPage from "./pages/CalendarPage";
import DayPage from "./pages/DayPage";
import Timetables from "./pages/Timetables";
import Templates from "./pages/Templates";
import Insights from "./pages/Insights";
import Settings from "./pages/Settings";
import Help from "./pages/Help";
import { Privacy, Terms } from "./pages/Legal";

/** Every signed-in page shares the sidebar shell. */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <Protected>
      <AppShell>{children}</AppShell>
    </Protected>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Switch>
          {/* Public */}
          <Route path="/" component={Home} />
          <Route path="/login" component={Login} />
          <Route path="/register" component={Register} />
          <Route path="/forgot-password" component={ForgotPassword} />
          <Route path="/privacy" component={Privacy} />
          <Route path="/terms" component={Terms} />

          {/* Signed in */}
          <Route path="/app">
            <Shell>
              <Overview />
            </Shell>
          </Route>
          <Route path="/app/calendar">
            <Shell>
              <CalendarPage />
            </Shell>
          </Route>
          <Route path="/app/day/:date">
            <Shell>
              <DayPage />
            </Shell>
          </Route>
          <Route path="/app/timetables">
            <Shell>
              <Timetables />
            </Shell>
          </Route>
          <Route path="/app/templates">
            <Shell>
              <Templates />
            </Shell>
          </Route>
          <Route path="/app/insights">
            <Shell>
              <Insights />
            </Shell>
          </Route>
          <Route path="/app/settings">
            <Shell>
              <Settings />
            </Shell>
          </Route>
          <Route path="/app/help">
            <Shell>
              <Help />
            </Shell>
          </Route>

          <Route>
            {() => (
              <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center">
                <p className="dg-eyebrow">404</p>
                <h1 className="font-display text-2xl font-semibold text-foreground">
                  This page does not exist
                </h1>
                <a
                  href="/"
                  className="mt-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  Return to DAYGRID
                </a>
              </div>
            )}
          </Route>
        </Switch>
      </ToastProvider>
    </ThemeProvider>
  );
}
