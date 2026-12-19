import type { ReactNode } from "react";
import { PortalHeroHeader } from "../shared/PortalHeroHeader";

interface DirectorSectionHeroProps {
    badge: string;
    badgeIcon?: ReactNode;
    extraBadges?: ReactNode;
    title: string;
    subtitle: string;
    metaPills?: ReactNode;
    actions?: ReactNode;
    children?: ReactNode;
}

/**
 * Shared Executive Hero Header used across all School Director screens in UniPort,
 * powered by the unified Left-to-Right PortalHeroHeader component for cross-role parity.
 */
export function DirectorSectionHero(props: DirectorSectionHeroProps) {
    return <PortalHeroHeader {...props} />;
}

