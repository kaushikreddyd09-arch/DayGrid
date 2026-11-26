import { Redirect } from "wouter";

/**
 * The scaffold's example page. DAYGRID's real dashboard is /app (Overview),
 * so this path simply forwards there and keeps old links working.
 */
export default function Dashboard() {
  return <Redirect to="/app" />;
}
