"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutGrid, PanelLeftClose, PanelLeftOpen, Upload } from "lucide-react";
import { hueStyle } from "@/lib/hue";
import { Mark, NAME } from "./landing/bits";
import SignOut from "./SignOut";
import Spark from "./Spark";

type Props = {
  collapsed: boolean;
  boards: { slug: string; title: string }[];
  user: { name: string; email: string } | null;
  children: React.ReactNode;
};

/** The frame around every signed-in page: sidebar with your boards, content on the right. */
export default function Sidebar({ collapsed: initial, boards, user, children }: Props) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(initial);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `lanes-side=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  };
  const current = (href: string) => (path === href ? "page" : undefined);

  return (
    <div className={`shell${collapsed ? " collapsed" : ""}`}>
      <aside className="side" aria-label="Sidebar">
        <div className="side-top">
          <Link href="/boards" className="side-brand" title={NAME}>
            <Mark size={20} />
            <span className="side-brand-name">{NAME.toLowerCase()}</span>
          </Link>
          <button
            className="ghost icon sm side-collapse"
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        </div>

        <Link href="/new" className="btn ai" title="Describe a new board">
          <Spark />
          <span className="label">New board</span>
        </Link>

        <nav className="side-nav" aria-label="Main">
          <Link href="/boards" className="side-link" aria-current={current("/boards")} title="All boards">
            <LayoutGrid size={16} />
            <span>All boards</span>
          </Link>
          <Link href="/new?tab=json" className="side-link" title="Import JSON">
            <Upload size={16} />
            <span>Import JSON</span>
          </Link>
        </nav>

        {boards.length > 0 && (
          <nav className="side-list" aria-label="Your boards">
            <h2>Your boards</h2>
            {boards.map((b) => {
              const href = `/p/${b.slug}`;
              return (
                <Link
                  key={b.slug}
                  href={href}
                  className="side-link"
                  aria-current={path === href || path.startsWith(`${href}/`) ? "page" : undefined}
                  title={b.title}
                >
                  <span className="swatch" style={hueStyle(b.slug)} />
                  <span>{b.title}</span>
                </Link>
              );
            })}
          </nav>
        )}

        <div className="side-foot">
          {user?.email && (
            <div className="side-who">
              <strong>{user.name || user.email.split("@")[0]}</strong>
              <span>{user.email}</span>
            </div>
          )}
          <SignOut compact={collapsed} />
        </div>
      </aside>
      <div className="main">{children}</div>
    </div>
  );
}
