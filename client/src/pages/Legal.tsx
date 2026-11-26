import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand";

function LegalLayout({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-hairline">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
          <Link to="/" className="dg-focus rounded-md">
            <Logo size="sm" />
          </Link>
          <Link
            to="/"
            className="dg-focus inline-flex items-center gap-1.5 rounded-md text-xs text-taupe hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" /> Back
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
        <p className="dg-eyebrow">{updated}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-foreground/80">{children}</div>
      </main>
      <footer className="border-t border-hairline">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-taupe">
          <span>© {new Date().getFullYear()} DAYGRID</span>
          <div className="flex gap-4">
            <Link to="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="font-display text-base font-semibold text-foreground">{children}</h2>;
}

export function Privacy() {
  return (
    <LegalLayout title="Privacy Policy" updated="Last updated 25 November 2026">
      <p>
        DAYGRID is a personal time-planning application. This policy describes exactly what the
        application stores, why, and who can see it. It describes the software as built — not an
        aspiration.
      </p>

      <section className="space-y-2">
        <H>What we collect</H>
        <p>
          <strong className="text-foreground">Your name and username.</strong> Your full name is
          used to greet you and to label your account. Your username is how you sign in and is
          unique across the service, case-insensitively.
        </p>
        <p>
          <strong className="text-foreground">A password.</strong> Stored only as a bcrypt hash. The
          plain password is never written to the database and cannot be read back by anyone,
          including the operator of this service.
        </p>
        <p>
          <strong className="text-foreground">A recovery code.</strong> Generated on the server when
          you register, shown to you once, and stored only as a hash. It is the only way to reset a
          forgotten password.
        </p>
        <p>
          <strong className="text-foreground">Your planning data.</strong> The activities, times,
          categories, descriptions, completion marks, templates and preferences you create.
        </p>
        <p>
          <strong className="text-foreground">No email address.</strong> DAYGRID does not ask for,
          collect or store an email address, and does not send email of any kind.
        </p>
      </section>

      <section className="space-y-2">
        <H>Why we store it</H>
        <p>
          Solely to run the application for you: to authenticate you, to show your timetables on any
          device you sign in from, and to calculate the insights you see. There is no advertising,
          no profiling, no analytics product and no third-party tracking script in this application.
        </p>
      </section>

      <section className="space-y-2">
        <H>Who can see your data</H>
        <p>
          Only you. Every database read and write is scoped to the account resolved from your
          verified session on the server. The application never accepts a user identifier from the
          browser, so altering a request cannot expose another person's records. Your password hash
          and recovery-code hash are never returned by any endpoint.
        </p>
      </section>

      <section className="space-y-2">
        <H>Cookies and local storage</H>
        <p>
          One session cookie keeps you signed in; it is HTTP-only and is not readable by page
          scripts. Your browser's local storage holds two small preferences — your theme and your
          time format — so the interface renders correctly before any request completes. Neither is
          used to track you.
        </p>
      </section>

      <section className="space-y-2">
        <H>Retention and deletion</H>
        <p>
          Your data is kept for as long as your account exists. Deleting an activity or a template
          removes it from the database immediately. There is no self-service account deletion in
          this version; if you need an account removed, raise it with whoever administers this
          workspace.
        </p>
      </section>

      <section className="space-y-2">
        <H>Your responsibilities</H>
        <p>
          Keep your password and recovery code private. Because no email address is collected, a
          lost recovery code cannot be replaced by proving ownership of an inbox — there is no
          second channel. Treat the code as the key to your account.
        </p>
      </section>
    </LegalLayout>
  );
}

export function Terms() {
  return (
    <LegalLayout title="Terms of Service" updated="Last updated 25 November 2026">
      <p>
        These terms cover your use of DAYGRID. By creating an account you accept them.
      </p>

      <section className="space-y-2">
        <H>The service</H>
        <p>
          DAYGRID is a personal timetable planner. It lets you record activities against dates
          between 1 January 2025 and 31 December 2200, save reusable templates, and review
          statistics calculated from your own records. It is a planning tool, not a calendar
          synchronisation service: it does not connect to Google Calendar, Outlook or any other
          external calendar, and it does not send reminders or notifications outside the app.
        </p>
      </section>

      <section className="space-y-2">
        <H>Your account</H>
        <p>
          You are responsible for the accuracy of your registration details and for keeping your
          password and recovery code secure. One account per person. Usernames are unique and
          case-insensitive, and are permanent once registered. You must not attempt to access
          another person's account or data.
        </p>
      </section>

      <section className="space-y-2">
        <H>Your content</H>
        <p>
          Everything you enter remains yours. You grant the application only the permission needed
          to store and display it back to you. Do not use DAYGRID to store unlawful material.
        </p>
      </section>

      <section className="space-y-2">
        <H>Availability and data loss</H>
        <p>
          The application is provided as-is. While your data is stored in a database rather than in
          your browser, no service can guarantee against every failure. Keep your own copy of
          anything you could not afford to lose.
        </p>
      </section>

      <section className="space-y-2">
        <H>Changes</H>
        <p>
          Features may change as the application develops. Where a change materially affects how
          your data is handled, this page will be updated and the date at the top revised.
        </p>
      </section>

      <section className="space-y-2">
        <H>Ending your use</H>
        <p>
          You may stop using DAYGRID at any time and sign out from Settings. Account removal is
          handled by the administrator of this workspace.
        </p>
      </section>
    </LegalLayout>
  );
}
