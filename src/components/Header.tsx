
import Link from "next/link";

export default function Header() {
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        <span className="brand-mark">
          <i />
          <i />
        </span>
        Backrise
      </Link>

      <nav>
        <Link href="/discover">Discover</Link>
        <Link href="/post">I have an idea</Link>
        <Link href="/post?type=offer">
          I&apos;m looking to invest
        </Link>
        <Link href="/messages">Messages</Link>
      </nav>

      <div className="header-actions">
        <Link href="/login" className="signin">
          Sign in
        </Link>

        <Link href="/register" className="button button-dark">
          Join free
        </Link>
      </div>
    </header>
  );
}
