import { useState } from "react";
import type { AchievementTier } from "../shared/achievements";
import { getAvatarInitial, isCustomAvatarDataUrl, resolvePlayerAvatar } from "../shared/avatarUtils";
import {
  RANK_TIER_LABELS,
  type RankTier,
  type ResolvedPlayerAvatarProfile,
} from "../shared/playerProfile";

interface PlayerAvatarProps {
  avatar?: string;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  level?: number;
  levelTier?: AchievementTier;
  levelTitle?: string;
  rankTier?: RankTier;
  showLevelBadge?: boolean;
  showRankAura?: boolean;
  syncedProfile?: ResolvedPlayerAvatarProfile | null;
  className?: string;
}

const SIZE_MAP = {
  xs: "h-8 w-8 text-xs",
  sm: "h-10 w-10 text-sm",
  md: "h-12 w-12 text-base",
  lg: "h-14 w-14 text-lg",
  xl: "h-16 w-16 text-xl",
};

const RANK_BORDER_CLASS: Record<RankTier, string> = {
  bronze: "border-[#B87D52]/55",
  silver: "border-[#B8C5D1]/60",
  gold: "border-[#D4A853]/75",
  platinum: "border-[#8FC2BC]/75",
  diamond: "border-[#8FC4E3]/80",
  master: "border-[#EBD392]/90",
};

function mapAchievementTierToRankTier(
  tier?: AchievementTier,
): RankTier | undefined {
  if (!tier) return undefined;
  if (tier === "obsidian") return "master";
  return tier;
}

export function PlayerAvatar({
  avatar,
  name,
  size = "sm",
  levelTier,
  rankTier,
  showRankAura = false,
  syncedProfile = null,
  className = "",
}: PlayerAvatarProps) {
  const effectiveAvatar = avatar ?? syncedProfile?.avatar ?? "default";
  const effectiveRankTier: RankTier =
    rankTier ??
    syncedProfile?.rankTier ??
    mapAchievementTierToRankTier(levelTier ?? syncedProfile?.levelInfo.tier) ??
    "bronze";

  const portrait = resolvePlayerAvatar(effectiveAvatar, name);
  const imageSrc = isCustomAvatarDataUrl(portrait) ? portrait : `/avatars/${portrait}.webp`;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const sizeClass = SIZE_MAP[size];
  const ringClass = showRankAura
    ? RANK_BORDER_CLASS[effectiveRankTier]
    : "border-white/[0.16]";

  return (
    <div
      className="relative inline-flex shrink-0 select-none"
      title={
        showRankAura ? `${RANK_TIER_LABELS[effectiveRankTier]}段位` : undefined
      }
    >
      <div
        data-rank-tier={showRankAura ? effectiveRankTier : undefined}
        className={`${sizeClass} relative z-10 shrink-0 overflow-hidden rounded-full border-[1.5px] bg-[#121618] ${ringClass} ${className}`}
      >
        {imageSrc !== failedSrc ? (
          <img
            src={imageSrc}
            alt={name || "玩家头像"}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(imageSrc)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1C2421] to-[#0E1311] font-display font-bold text-[#E8CF96]">
            {getAvatarInitial(name)}
          </span>
        )}
      </div>
    </div>
  );
}
