import { Redirect } from "wouter";

/**
 * The scaffold's example signup page. DAYGRID registers with a username and a
 * recovery code at /register, so this path forwards there.
 */
export default function Signup() {
  return <Redirect to="/register" />;
}
