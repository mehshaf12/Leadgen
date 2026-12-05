"use client";

import { useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/lib/auth-actions";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  ChevronDown,
  Command,
  Download,
  House,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PhoneCall,
  Radar,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Target,
  User,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { UsageBar, UsageBarSkeleton } from "@/components/ui/usage-bar";
import { usePwaInstall } from "@/components/pwa/pwa-runtime";

const USE_CASES = [
  {
    icon: PhoneCall,
    index: "01",
    title: "Cold callers",
    description: "Build ready-to-dial lead lists without hours of manual research.",
    detail: "Dial-ready leads",
    href: "/#use-case-cold-callers",
  },
  {
    icon: Target,
    index: "02",
    title: "Sales team",
    description: "Find target accounts and build a stronger outbound pipeline.",
    detail: "Prospecting",
    href: "/#use-case-sales-teams",
  },
  {
    icon: BriefcaseBusiness,
    index: "03",
    title: "Agencies & freelancers",
    description: "Source companies that fit your next client campaign.",
    detail: "Client sourcing",
    href: "/#use-case-agencies-freelancers",
  },
  {
    icon: Store,
    index: "04",
    title: "Local business marketing",
    description: "Discover local businesses by location and category.",
    detail: "Local discovery",
    href: "/#use-case-local-business-marketing",
  },
];

const ACCOUNT_LINKS = [
  { icon: User, label: "My account", href: "/dashboard/account" },
  { icon: BarChart3, label: "Insights", href: "/dashboard/insights" },
  { icon: Star, label: "Favorites", href: "/dashboard/favorites" },
];

type AccountUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  /** Set by the server for the admin only. */
  isAdmin?: boolean;
};

interface NavBarProps {
  isAuthenticated?: boolean;
  user?: AccountUser | null;
}

// Replace this with your actual public GitHub repository URL.
const GITHUB_REPO_URL =
  "https://github.com/mehshaf12/Leadgen";

const GITHUB_STAR_PARTICLES = [
  { x: -10, y: -10, rotate: -35, delay: 0 },
  { x: 11, y: -12, rotate: 35, delay: 0.07 },
  { x: 14, y: 5, rotate: 65, delay: 0.13 },
  { x: -12, y: 7, rotate: -65, delay: 0.19 },
] as const;

const transition = {
  duration: 0.24,
  ease: [0.16, 1, 0.3, 1] as const,
};

type UseCase = (typeof USE_CASES)[number];

function normalizeHeading(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function findUseCaseTarget(useCase: UseCase) {
  const id = useCase.href.split("#")[1];
  // The pinned desktop scene and compact mobile card have different scroll destinations.
  const visibleAnchor = Array.from(document.querySelectorAll<HTMLElement>("[data-use-case-anchor]"))
    .find((element) => element.dataset.useCaseAnchor === id && element.getClientRects().length > 0);
  if (visibleAnchor) return { element: visibleAnchor, hasId: true };
  const byId = id ? document.getElementById(id) : null;

  if (byId) return { element: byId, hasId: true };

  const aliases =
    useCase.title === "Sales team"
      ? ["sales team", "sales teams"]
      : [
          useCase.title,
          useCase.title.replace(
            "Agencies & freelancers",
            "Agencies and freelancers",
          ),
        ];

  const normalizedAliases = aliases.map(normalizeHeading);

  const headings = Array.from(
    document.querySelectorAll<HTMLElement>(
      "h1, h2, h3, h4, h5, h6, [data-use-case-title]",
    ),
  );

  const heading = headings.find((element) => {
    const text = normalizeHeading(element.textContent ?? "");
    return normalizedAliases.some(
      (alias) => text === alias || text.includes(alias),
    );
  });

  if (heading) {
    const card = heading.closest<HTMLElement>(
      "[data-use-case], article, a, button",
    );

    return {
      element: card ?? heading.parentElement?.parentElement ?? heading,
      hasId: false,
    };
  }

  const section =
    document.getElementById("use-cases") ??
    document.getElementById("use-cases-section");

  return section ? { element: section, hasId: false } : null;
}

function scrollToUseCase(useCase: UseCase, reduceMotion: boolean) {
  const match = findUseCaseTarget(useCase);
  if (!match) return;

  match.element.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: match.element.dataset.useCaseAnchor ? "start" :
      match.hasId &&
      match.element.id === useCase.href.split("#")[1]
        ? "center"
        : "start",
  });

  if (match.hasId) {
    window.history.replaceState(null, "", useCase.href);
  } else if (window.location.hash) {
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  }
}

/** Round gradient avatar showing the user's first initial. */
function AvatarBadge({
  initial,
  className = "",
}: {
  initial: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${className}`}
      style={{ background: "var(--gradient-signature)" }}
    >
      {initial}
    </span>
  );
}

/** Animated GitHub repository link. */
function GitHubStarButton({
  reduceMotion,
  mobile = false,
}: {
  reduceMotion: boolean;
  mobile?: boolean;
}) {
  return (
    <motion.a
      href={GITHUB_REPO_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Star LeadGen on GitHub (opens in a new tab)"
      initial="rest"
      animate="rest"
      whileHover={reduceMotion ? undefined : "hover"}
      whileFocus={reduceMotion ? undefined : "hover"}
      className={`group/github relative inline-flex shrink-0 items-center justify-center gap-2 overflow-visible rounded-xl border border-white/10 bg-white/[0.035] font-medium text-foreground transition-colors duration-200 hover:border-accent-violet/40 hover:bg-accent-violet/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70 ${
        mobile
          ? "w-full min-h-11 justify-center gap-1.5 rounded-lg px-1.5 py-1.5 text-[11px] leading-tight"
          : "h-9 px-2.5 text-[12px]"
      }`}
    >
      <span className={`relative flex shrink-0 items-center justify-center ${mobile ? "size-4" : "size-5"}`}>
        <motion.span
          className="relative z-10"
          variants={{
            rest: { rotate: 0, scale: 1 },
            hover: {
              rotate: [0, -12, 12, 0],
              scale: [1, 1.24, 1.05],
            },
          }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        >
          <Star className="size-4 text-accent-cyan transition-colors duration-200 group-hover/github:fill-current group-focus-visible/github:fill-current" />
        </motion.span>

        {GITHUB_STAR_PARTICLES.map((particle, index) => (
          <motion.span
            key={index}
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 text-accent-violet"
            variants={{
              rest: {
                opacity: 0,
                scale: 0,
                x: 0,
                y: 0,
              },
              hover: {
                opacity: [0, 1, 0],
                scale: [0.35, 1, 0.25],
                x: [0, particle.x, particle.x * 1.35],
                y: [0, particle.y, particle.y * 1.45],
                rotate: [0, particle.rotate, particle.rotate * 1.5],
              },
            }}
            transition={{
              duration: 0.65,
              delay: particle.delay,
              repeat: Infinity,
              repeatDelay: 0.15,
              ease: "easeOut",
            }}
          >
            <Star className="size-2 fill-current" />
          </motion.span>
        ))}
      </span>

      <span className={mobile ? "inline" : "hidden lg:inline"}>
        Star on GitHub
      </span>

      <ArrowUpRight
        className={`size-3.5 text-muted-foreground transition-transform duration-200 group-hover/github:-translate-y-0.5 group-hover/github:translate-x-0.5 group-hover/github:text-accent-cyan ${
          mobile ? "hidden" : ""
        }`}
      />
    </motion.a>
  );
}

/** The same install entry point on desktop and mobile. No automatic prompts. */
function InstallAppLink({ onClick }: { onClick: () => void }) {
  return (
    <Link
      href="/install"
      prefetch={false}
      onClick={onClick}
      aria-label="Install LeadGen app"
      className="group/install inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-accent-cyan/30 bg-accent-cyan/[0.08] px-2.5 text-[12px] font-semibold text-accent-cyan transition-colors hover:border-accent-cyan/60 hover:bg-accent-cyan/[0.15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-cyan/70 lg:h-9 lg:px-3"
    >
      <Download aria-hidden="true" className="size-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover/install:translate-y-0.5" />
      <span>Install<span className="hidden min-[390px]:inline"> app</span></span>
    </Link>
  );
}

export function NavBar({
  isAuthenticated = false,
  user: userProp = null,
}: NavBarProps) {
  const [useCasesOpen, setUseCasesOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [fetchedUser, setFetchedUser] = useState<AccountUser | null>(null);
  const [usage, setUsage] = useState<{
    used: number;
    limit: number;
  } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [brandHovered, setBrandHovered] = useState(false);

  const navRef = useRef<HTMLDivElement | null>(null);
  const pendingUseCaseRef = useRef<UseCase | null>(null);

  const { installed: pwaInstalled } = usePwaInstall();
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const account = userProp ?? fetchedUser;

  const accountLinks = account?.isAdmin
    ? [...ACCOUNT_LINKS, { icon: ShieldCheck, label: "Admin", href: "/admin" }]
    : ACCOUNT_LINKS;

  const accountLabel = account?.name || account?.email || "";
  const initial = (accountLabel || "?").trim().charAt(0).toUpperCase();

  useEffect(() => {
    if (!isAuthenticated || userProp) return;

    let cancelled = false;

    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.user) {
          setFetchedUser(json.user);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, userProp]);

  useEffect(() => {
    if (!isAuthenticated || !(accountOpen || mobileOpen)) return;

    let cancelled = false;

    fetch("/api/usage", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) {
          setUsage({ used: json.used, limit: json.limit });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, accountOpen, mobileOpen]);

  useEffect(() => {
    const updateScrollState = () => {
      setScrolled(window.scrollY > 18);
    };

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", updateScrollState);
    };
  }, []);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (
        navRef.current &&
        !navRef.current.contains(event.target as Node)
      ) {
        setUseCasesOpen(false);
        setAccountOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setUseCasesOpen(false);
        setMobileOpen(false);
        setAccountOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setUseCasesOpen(false);
    setMobileOpen(false);
    setAccountOpen(false);

    const pendingUseCase = pendingUseCaseRef.current ?? USE_CASES.find(item => item.href.split("#")[1] === window.location.hash.slice(1));

    if (pathname !== "/" || !pendingUseCase) return;

    let secondFrame = 0;

    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        scrollToUseCase(pendingUseCase, Boolean(reduceMotion));

        if (pendingUseCaseRef.current === pendingUseCase) {
          pendingUseCaseRef.current = null;
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);

      if (secondFrame) {
        window.cancelAnimationFrame(secondFrame);
      }
    };
  }, [pathname, reduceMotion]);

  const toggleUseCases = () => {
    setMobileOpen(false);
    setAccountOpen(false);
    setUseCasesOpen((open) => !open);
  };

  const toggleAccount = () => {
    setMobileOpen(false);
    setUseCasesOpen(false);
    setAccountOpen((open) => !open);
  };

  const closeMenus = () => {
    setUseCasesOpen(false);
    setMobileOpen(false);
    setAccountOpen(false);
  };

  const handleSignOut = async () => {
    setSigningOut(true);

    try {
      await signOutAction();
    } catch {
      setSigningOut(false);
    }
  };

  const handleUseCaseClick = (
    event: ReactMouseEvent<HTMLAnchorElement>,
    useCase: UseCase,
  ) => {
    closeMenus();
    pendingUseCaseRef.current = useCase;

    if (pathname === "/") {
      event.preventDefault();
      pendingUseCaseRef.current = null;

      window.requestAnimationFrame(() => {
        scrollToUseCase(useCase, Boolean(reduceMotion));
      });
    }
  };

  const navLinkClass = (active: boolean) =>
    `relative rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70 ${
      active ? "text-foreground" : "text-muted-foreground"
    }`;

  return (
    <div ref={navRef}>
      <motion.header
        initial={reduceMotion ? false : { opacity: 0, y: -18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.55,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="fixed inset-x-0 top-3 z-50 px-3 sm:top-4 sm:px-5"
      >
        <div
          className={`glass relative mx-auto flex max-w-5xl items-center justify-between rounded-2xl border px-3.5 transition-[height,background-color,box-shadow,border-color] duration-300 sm:px-4 ${
            scrolled
              ? "h-[50px] lg:h-[52px] border-white/15 bg-background/85 shadow-xl shadow-black/35 backdrop-blur-2xl"
              : "h-[52px] lg:h-[60px] border-white/10 shadow-2xl shadow-black/25"
          }`}
          style={{
            borderColor: scrolled
              ? "color-mix(in oklch, var(--accent-violet) 32%, var(--border))"
              : "color-mix(in oklch, var(--accent-violet) 22%, var(--border))",
          }}
        >
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-x-5 top-0 h-px origin-left"
            style={{ background: "var(--gradient-signature)" }}
            animate={{
              scaleX: scrolled ? 0.65 : 1,
              opacity: scrolled ? 0.45 : 0.85,
            }}
            transition={transition}
          />

          {/* Brand */}
          <Link
            href="/"
            aria-label="LeadGen home"
            onMouseEnter={() => setBrandHovered(true)}
            onMouseLeave={() => setBrandHovered(false)}
            onFocus={() => setBrandHovered(true)}
            onBlur={() => setBrandHovered(false)}
            className="group relative z-10 flex min-w-0 items-center gap-2.5 rounded-xl min-[390px]:min-w-[156px] outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70"
          >
            <motion.span
              className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.06]"
              whileHover={
                reduceMotion ? undefined : { rotate: -7, scale: 1.05 }
              }
              transition={transition}
            >
              <motion.span
                aria-hidden
                className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{ background: "var(--gradient-signature)" }}
              />

              <motion.span
                animate={
                  brandHovered && !reduceMotion
                    ? { rotate: 90, scale: 0.9 }
                    : { rotate: 0, scale: 1 }
                }
                transition={transition}
                className="relative"
              >
                {brandHovered ? (
                  <Sparkles className="size-4 text-white" />
                ) : (
                  <Radar className="size-4 text-accent-cyan" />
                )}
              </motion.span>
            </motion.span>

            <span className="relative block h-6 min-w-0 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                {!brandHovered ? (
                  <motion.span
                    key="brand"
                    initial={
                      reduceMotion
                        ? false
                        : {
                            y: 11,
                            opacity: 0,
                            filter: "blur(4px)",
                          }
                    }
                    animate={{
                      y: 0,
                      opacity: 1,
                      filter: "blur(0px)",
                    }}
                    exit={
                      reduceMotion
                        ? undefined
                        : {
                            y: -10,
                            opacity: 0,
                            filter: "blur(4px)",
                          }
                    }
                    transition={transition}
                    className="block whitespace-nowrap font-display text-[17px] font-semibold tracking-[-0.055em]"
                  >
                    Lead<span className="text-gradient">Gen</span>
                  </motion.span>
                ) : (
                  <motion.span
                    key="promise"
                    initial={
                      reduceMotion
                        ? false
                        : {
                            y: 11,
                            opacity: 0,
                            filter: "blur(4px)",
                          }
                    }
                    animate={{
                      y: 0,
                      opacity: 1,
                      filter: "blur(0px)",
                    }}
                    exit={
                      reduceMotion
                        ? undefined
                        : {
                            y: -10,
                            opacity: 0,
                            filter: "blur(4px)",
                          }
                    }
                    transition={transition}
                    className="block whitespace-nowrap pt-0.5 text-[12px] font-semibold tracking-[-0.02em]"
                  >
                    Find<span className="text-white/45">.</span>{" "}
                    <span className="text-gradient">Enrich.</span>{" "}
                    <span className="text-white/75">Connect.</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </Link>

          {/* Desktop navigation */}
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {/* NEW: Home button */}
            <Link
              href="/#home"
              onClick={closeMenus}
              className={navLinkClass(pathname === "/")}
              aria-label="Home"
            >
              {pathname === "/" && (
                <motion.span
                  layoutId="leadgen-nav-active"
                  className="absolute inset-0 -z-10 rounded-full bg-accent/80"
                  transition={transition}
                />
              )}
              Home
            </Link>

            <button
              type="button"
              onClick={toggleUseCases}
              aria-expanded={useCasesOpen}
              aria-controls="use-cases-menu"
              className={`${navLinkClass(useCasesOpen)} group inline-flex items-center gap-1.5`}
            >
              Use cases
              <ChevronDown
                className={`size-3.5 transition-transform duration-300 ${
                  useCasesOpen
                    ? "rotate-180 text-accent-violet"
                    : "text-muted-foreground group-hover:text-foreground"
                }`}
              />

              {useCasesOpen && (
                <motion.span
                  layoutId="leadgen-nav-active"
                  className="absolute inset-0 -z-10 rounded-full bg-accent/80"
                  transition={transition}
                />
              )}
            </button>

            <Link
              href="/about"
              className={navLinkClass(pathname.startsWith("/about"))}
            >
              {pathname.startsWith("/about") && (
                <motion.span
                  layoutId="leadgen-nav-active"
                  className="absolute inset-0 -z-10 rounded-full bg-accent/80"
                  transition={transition}
                />
              )}
              About developer
            </Link>
          </nav>

          {/* Desktop actions */}
          <div className="hidden items-center gap-1.5 lg:flex">
            {/* NEW: Animated GitHub star button */}
            <GitHubStarButton reduceMotion={Boolean(reduceMotion)} />
            {!pwaInstalled && <InstallAppLink onClick={closeMenus} />}

            {isAuthenticated ? (
              <>
                <Button
                  asChild
                  size="sm"
                  className="group h-9 gap-2 rounded-xl px-3.5 shadow-lg shadow-accent-violet/10 transition-all hover:-translate-y-0.5 hover:shadow-accent-violet/20"
                >
                  <Link href="/dashboard">
                    <LayoutDashboard className="size-3.5" />
                    Find businesses
                    <ArrowUpRight className="size-3.5 opacity-50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </Link>
                </Button>

                <button
                  type="button"
                  onClick={toggleAccount}
                  aria-label="My account menu"
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                  aria-controls="account-menu"
                  className={`ml-1 rounded-full outline-none transition-all duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-accent-violet/70 ${
                    accountOpen
                      ? "ring-2 ring-accent-violet/60 ring-offset-2 ring-offset-background"
                      : ""
                  }`}
                >
                  <AvatarBadge initial={initial} className="size-9 text-sm" />
                </button>
              </>
            ) : (
              <>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="h-9 rounded-xl px-3 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Link href="/login">Sign in</Link>
                </Button>

                <Button
                  asChild
                  size="sm"
                  className="group h-9 gap-2 rounded-xl px-4 shadow-lg shadow-accent-violet/15 transition-all hover:-translate-y-0.5 hover:shadow-accent-violet/25"
                >
                  <Link href="/register">
                    Get started
                    <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile actions: install remains visible without opening the menu. */}
          <div className="relative z-10 ml-2 flex shrink-0 items-center gap-1.5 lg:hidden">
            {!pwaInstalled && <InstallAppLink onClick={closeMenus} />}
            <button
              type="button"
              onClick={() => {
                setUseCasesOpen(false);
                setAccountOpen(false);
                setMobileOpen((open) => !open);
              }}
              className="relative z-10 flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-muted-foreground transition-colors hover:bg-white/[0.09] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70 lg:hidden"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
            >
              <AnimatePresence mode="wait" initial={false}>
                {mobileOpen ? (
                  <motion.span
                    key="close"
                    initial={{ rotate: -70, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: 70, opacity: 0 }}
                    transition={transition}
                  >
                    <X className="size-4" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="menu"
                    initial={{ rotate: 70, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: -70, opacity: 0 }}
                    transition={transition}
                  >
                    <Menu className="size-4" />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>

        {/* Desktop use-cases panel */}
        <AnimatePresence>
          {useCasesOpen && (
            <motion.div
              id="use-cases-menu"
              initial={
                reduceMotion
                  ? false
                  : {
                      opacity: 0,
                      y: -8,
                      scale: 0.985,
                      filter: "blur(8px)",
                    }
              }
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                filter: "blur(0px)",
              }}
              exit={
                reduceMotion
                  ? undefined
                  : {
                      opacity: 0,
                      y: -7,
                      scale: 0.99,
                      filter: "blur(6px)",
                    }
              }
              transition={transition}
              className="glass mx-auto mt-2 hidden w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-background/90 shadow-2xl shadow-black/40 backdrop-blur-2xl lg:block"
            >
              <div className="grid lg:grid-cols-[0.72fr_1.28fr]">
                <div className="relative flex flex-col justify-between overflow-hidden border-b border-white/10 p-4 lg:border-b-0 lg:border-r">
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full opacity-25 blur-3xl"
                    style={{ background: "var(--gradient-signature)" }}
                  />

                  <div className="relative">
                    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent-violet/25 bg-accent-violet/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.15em] text-accent-cyan">
                      <Sparkles className="size-3" />
                      Built for your workflow
                    </div>

                    <h2 className="max-w-xs font-display text-xl leading-tight tracking-tight sm:text-2xl">
                      One engine.{" "}
                      <span className="text-gradient">
                        More opportunities.
                      </span>
                    </h2>

                    <p className="mt-3 max-w-xs text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
                      Find the right businesses, enrich the details, and turn
                      research into a useful pipeline.
                    </p>
                  </div>

                  <Link
                    href="/dashboard"
                    onClick={closeMenus}
                    className="group relative mt-3 inline-flex w-fit items-center gap-2 text-xs font-semibold text-foreground sm:text-sm"
                  >
                    Explore lead discovery
                    <ArrowRight className="size-3.5 text-accent-cyan transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-1 p-2 sm:grid-cols-2">
                  {USE_CASES.map((useCase, index) => (
                    <motion.div
                      key={useCase.title}
                      initial={
                        reduceMotion ? false : { opacity: 0, y: 8 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        ...transition,
                        delay: reduceMotion ? 0 : index * 0.045,
                      }}
                    >
                      <Link
                        href={useCase.href}
                        onClick={(event) =>
                          handleUseCaseClick(event, useCase)
                        }
                       className="group relative flex h-full min-h-[104px] flex-col overflow-hidden rounded-lg border border-transparent p-2.5 transition-colors duration-200 hover:border-white/10 hover:bg-white/[0.045] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70 sm:p-3"
                      >
                        <span className="absolute right-3 top-3 font-mono text-[10px] text-muted-foreground/50 transition-colors group-hover:text-accent-cyan">
                          {useCase.index}
                        </span>

                        <span className="mb-2 flex size-8 items-center justify-center rounded-lg border border-accent-violet/15 bg-accent-violet/10 transition-all duration-300 group-hover:scale-105 group-hover:border-accent-violet/35 group-hover:bg-accent-violet/20">
                          <useCase.icon className="size-4 text-accent-violet transition-transform duration-300 group-hover:-rotate-6" />
                        </span>

                        <span className="text-[13px] font-semibold tracking-tight text-foreground">
                          {useCase.title}
                        </span>

                        <span className="mt-1 text-[11px] leading-[1.55] text-muted-foreground">
                          {useCase.description}
                        </span>

                        <span className="mt-auto flex items-center gap-1 pt-1.5 text-[10px] font-medium text-accent-cyan opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100">
                          {useCase.detail}
                          <ArrowUpRight className="size-3" />
                        </span>
                      </Link>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Desktop account menu */}
        <AnimatePresence>
          {isAuthenticated && accountOpen && (
            <div className="mx-auto mt-2 hidden max-w-5xl justify-end lg:flex">
              <motion.div
                id="account-menu"
                role="menu"
                initial={
                  reduceMotion
                    ? false
                    : {
                        opacity: 0,
                        y: -8,
                        scale: 0.985,
                        filter: "blur(8px)",
                      }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  filter: "blur(0px)",
                }}
                exit={
                  reduceMotion
                    ? undefined
                    : {
                        opacity: 0,
                        y: -7,
                        scale: 0.99,
                        filter: "blur(6px)",
                      }
                }
                transition={transition}
                className="glass w-72 overflow-hidden rounded-2xl border border-white/10 bg-background/90 p-2 shadow-2xl shadow-black/40 backdrop-blur-2xl"
              >
                <div className="flex items-center gap-3 px-3 py-3">
                  <AvatarBadge initial={initial} className="size-10 text-base" />

                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold tracking-tight text-foreground">
                      {account?.name || "My account"}
                    </p>

                    {account?.email && (
                      <p className="truncate text-[11px] text-muted-foreground">
                        {account.email}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-3 pb-3 pt-1">
                  {usage ? (
                    <UsageBar
                      used={usage.used}
                      limit={usage.limit}
                      compact
                    />
                  ) : (
                    <UsageBarSkeleton compact />
                  )}
                </div>

                <div className="my-1 h-px bg-white/10" />

                <div className="flex flex-col gap-0.5">
                  {accountLinks.map((item, index) => (
                    <motion.div
                      key={item.href}
                      initial={
                        reduceMotion ? false : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        ...transition,
                        delay: reduceMotion ? 0 : index * 0.04,
                      }}
                    >
                      <Link
                        href={item.href}
                        role="menuitem"
                        onClick={closeMenus}
                        className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-colors duration-200 hover:bg-white/[0.05] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70 ${
                          pathname.startsWith(item.href)
                            ? "bg-white/[0.04] text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        <item.icon className="size-4 text-accent-violet transition-transform duration-300 group-hover:-rotate-6" />
                        {item.label}
                        <ArrowUpRight className="ml-auto size-3.5 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-70" />
                      </Link>
                    </motion.div>
                  ))}
                </div>

                <div className="my-1 h-px bg-white/10" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] text-muted-foreground transition-colors duration-200 hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70 disabled:opacity-60"
                >
                  {signingOut ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <LogOut className="size-4" />
                  )}
                  Sign out
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Mobile navigation */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              id="mobile-navigation"
              initial={reduceMotion ? false : { opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8, scale: 0.97 }}
              transition={transition}
              style={{ maxHeight: "min(68dvh, 440px, calc(100dvh - 80px))" }}
              className="glass ml-auto mt-1.5 w-full max-w-[360px] origin-top-right overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-background/95 p-2 shadow-2xl shadow-black/40 backdrop-blur-2xl lg:hidden"
            >
              <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                <div className="grid grid-cols-2 gap-1">
                  <Link href="/#home" onClick={closeMenus} className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] leading-tight text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground motion-safe:active:scale-[0.97]">
                    <House className="size-4 shrink-0 text-accent-cyan" />
                    Home
                  </Link>
                  <Link href="/about" onClick={closeMenus} className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] leading-tight text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground motion-safe:active:scale-[0.97]">
                    <Sparkles className="size-4 shrink-0 text-accent-cyan" />
                    About developer
                  </Link>
                </div>

                <button type="button" onClick={() => setUseCasesOpen((open) => !open)} aria-expanded={useCasesOpen} aria-controls="mobile-use-cases" className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground">
                  <Command className="size-4 shrink-0 text-accent-cyan" />
                  Use cases
                  <ChevronDown className={`ml-auto size-3.5 transition-transform duration-300 ${useCasesOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence>
                  {useCasesOpen && (
                    <motion.div
                      id="mobile-use-cases"
                      initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={reduceMotion ? { duration: 0 } : transition}
                      className="overflow-hidden"
                    >
                      <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.06] bg-white/[0.025] p-1">
                        {USE_CASES.map((useCase, index) => (
                          <motion.div key={useCase.title} initial={reduceMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...transition, delay: reduceMotion ? 0 : index * 0.045 }} className="min-w-0">
                            <Link href={useCase.href} onClick={(event) => handleUseCaseClick(event, useCase)} className="flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] leading-tight text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground">
                              <useCase.icon className="size-3.5 shrink-0 text-accent-cyan" />
                              <span className="min-w-0 break-words">{useCase.title}</span>
                            </Link>
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {isAuthenticated && (
                  <>
                    <Button asChild size="sm" className="group h-11 w-full justify-center gap-2 rounded-lg text-[12px] shadow-lg shadow-accent-cyan/10 transition-transform motion-safe:active:scale-[0.97]">
                      <Link href="/dashboard" onClick={closeMenus}>
                        <LayoutDashboard className="size-4" />
                        Find businesses
                        <ArrowUpRight className="size-3.5 opacity-70 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </Link>
                    </Button>
                    <div className="mt-1 rounded-lg border border-white/[0.07] bg-white/[0.025] p-2">
                      <div className="flex items-center gap-2">
                        <AvatarBadge initial={initial} className="size-8 text-xs" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-semibold leading-tight text-foreground">{account?.name || "My account"}</p>
                          {account?.email && <p className="truncate text-[11px] leading-tight text-muted-foreground">{account.email}</p>}
                        </div>
                      </div>
                      <div className="mt-2 px-0.5">
                        {usage ? <UsageBar used={usage.used} limit={usage.limit} compact /> : <UsageBarSkeleton compact />}
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-0.5 border-t border-white/[0.07] pt-1">
                        {accountLinks.map((item, index) => (
                          <motion.div key={item.href} initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ ...transition, delay: reduceMotion ? 0 : index * 0.04 }} className="min-w-0">
                            <Link href={item.href} onClick={closeMenus} className={`flex min-h-11 items-center gap-2 rounded-lg px-2 py-1 text-[12px] leading-tight transition-colors hover:bg-white/[0.06] hover:text-foreground motion-safe:active:scale-[0.96] ${pathname.startsWith(item.href) ? "bg-accent-cyan/10 text-foreground" : "text-muted-foreground"}`}>
                              <item.icon className="size-3.5 shrink-0 text-accent-cyan" />
                              <span className="min-w-0 break-words">{item.label}</span>
                            </Link>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <div className="mt-1 grid grid-cols-2 items-center gap-1.5 border-t border-white/[0.07] pt-1.5">
                  <div className={isAuthenticated ? "min-w-0" : "col-span-2 min-w-0"}>
                    <GitHubStarButton reduceMotion={Boolean(reduceMotion)} mobile />
                  </div>
                  {isAuthenticated ? (
                    <Button type="button" variant="ghost" size="sm" onClick={handleSignOut} disabled={signingOut} className="h-11 min-w-0 gap-1.5 rounded-lg px-2 text-[12px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                      {signingOut ? <Loader2 className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}
                      Sign out
                    </Button>
                  ) : (
                    <>
                      <Button asChild variant="outline" size="sm" className="h-11 rounded-lg border-white/10 bg-white/[0.03] text-[12px]">
                        <Link href="/login" onClick={closeMenus}>Sign in</Link>
                      </Button>
                      <Button asChild size="sm" className="group h-11 gap-1.5 rounded-lg text-[12px]">
                        <Link href="/register" onClick={closeMenus}>Get started <ArrowUpRight className="size-3.5" /></Link>
                      </Button>
                    </>
                  )}
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      {/* Menu backdrop */}
      <AnimatePresence>
        {(useCasesOpen || mobileOpen || accountOpen) && (
          <motion.button
            type="button"
            aria-label="Close navigation menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            onClick={closeMenus}
            className="fixed inset-0 z-40 cursor-default bg-black/35 backdrop-blur-[2px]"
          />
        )}
      </AnimatePresence>
    </div>
  );
}
