import { useColorScheme } from "react-native";

const light = {
  background: "#F3F4F8",
  surface: "#FFFFFF",
  surfaceMuted: "#F6F7FA",
  text: "#1A1C23",
  textMuted: "#7A7F8C",
  border: "#E7E9EF",
  /** Search fields: a gray fill, so they don't look like the white cards. */
  searchFill: "#E4E6EC",
  primary: "#F2621B",
  primaryText: "#FFFFFF",
  primarySoft: "#FFEFE5",
  danger: "#E0383B",
  dangerSurface: "#FDECEC",
  success: "#16A34A",
  successSoft: "#E6F6EC",
  /** Dims the screen behind the voice overlay. */
  scrim: "rgba(16, 18, 24, 0.62)",
  /** Orange hero cards and the main buttons. */
  gradient: "linear-gradient(135deg, #FF5A1F 0%, #F4A42B 100%)",
  /** Listening: the mic turns red. */
  listeningGradient: "linear-gradient(135deg, #F43F5E 0%, #EF4444 100%)",
  cardShadow: "0px 4px 18px rgba(24, 28, 45, 0.06)",
  heroShadow: "0px 14px 28px rgba(242, 98, 27, 0.28)",
  barShadow: "0px -4px 20px rgba(24, 28, 45, 0.07)",
};

const dark: typeof light = {
  background: "#0F1115",
  surface: "#1A1D24",
  surfaceMuted: "#22262F",
  text: "#F2F3F5",
  textMuted: "#9399A6",
  border: "#2A2F38",
  searchFill: "#262B34",
  primary: "#FF7A33",
  primaryText: "#FFFFFF",
  primarySoft: "#3A2316",
  danger: "#FF6B6B",
  dangerSurface: "#3A1A1C",
  success: "#4ADE80",
  successSoft: "#163222",
  scrim: "rgba(0, 0, 0, 0.7)",
  gradient: "linear-gradient(135deg, #FF5A1F 0%, #F09A22 100%)",
  listeningGradient: "linear-gradient(135deg, #F43F5E 0%, #EF4444 100%)",
  cardShadow: "0px 0px 0px rgba(0, 0, 0, 0)",
  heroShadow: "0px 12px 26px rgba(0, 0, 0, 0.45)",
  barShadow: "0px -1px 0px rgba(255, 255, 255, 0.06)",
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}

/** Soft tints for the category cards, picked by position so each card looks different. */
const lightTints = [
  { soft: "#FFEFE5", strong: "#F2621B" },
  { soft: "#E6F0FF", strong: "#2F6FEB" },
  { soft: "#E6F6EC", strong: "#16A34A" },
  { soft: "#FDEAF3", strong: "#DB2777" },
  { soft: "#EFEAFE", strong: "#7C3AED" },
  { soft: "#FEF5DC", strong: "#C98A04" },
];
const darkTints: typeof lightTints = [
  { soft: "#3A2316", strong: "#FF8A4C" },
  { soft: "#172741", strong: "#6EA1FF" },
  { soft: "#163222", strong: "#4ADE80" },
  { soft: "#3A1729", strong: "#F472B6" },
  { soft: "#271C45", strong: "#A78BFA" },
  { soft: "#3A2E10", strong: "#FACC15" },
];

export function useTint(index: number) {
  const tints = useColorScheme() === "dark" ? darkTints : lightTints;
  return tints[index % tints.length]!;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;
