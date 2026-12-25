import RedditLogin from "./RedditLogin";

interface LoginNavProps {
  /**
   * The remote account handle for reauthentication.
   * Unused: Reddit's own login page handles picking the account.
   */
  initialAccountHandle?: string;
}

export default function LoginNav(_props: LoginNavProps) {
  return <RedditLogin />;
}
