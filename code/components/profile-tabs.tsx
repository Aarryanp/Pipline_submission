"use client";

import { FileText, Settings, User } from "lucide-react";
import { SideNav, WithSideNav } from "@/components/side-nav";

// Profile's three parts in the left menu: your profile (what businesses and
// matches see), your resume, and settings.
const ITEMS = [
  { key: "profile", label: "Profile", href: "/profile", icon: User },
  { key: "resume", label: "Resume", href: "/profile/resume", icon: FileText },
  { key: "settings", label: "Settings", href: "/settings", icon: Settings },
];

export function ProfileShell({ active, children }: { active: "profile" | "resume" | "settings"; children: React.ReactNode }) {
  return <WithSideNav nav={<SideNav label="Profile" items={ITEMS} active={active} />}>{children}</WithSideNav>;
}
