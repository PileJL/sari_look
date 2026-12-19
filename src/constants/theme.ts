import { useColorScheme } from "react-native";

const light = {
  background: "#F7F5F0",
  surface: "#FFFFFF",
  text: "#1C1B19",
  textMuted: "#6B6760",
  border: "#DDD8CE",
  primary: "#C2410C",
  primaryText: "#FFFFFF",
  danger: "#B91C1C",
  dangerSurface: "#FEE2E2",
};

const dark: typeof light = {
  background: "#151412",
  surface: "#211F1C",
  text: "#F3F1EC",
  textMuted: "#A29D94",
  border: "#3A3732",
  primary: "#F97316",
  primaryText: "#1C1B19",
  danger: "#FCA5A5",
  dangerSurface: "#3B1717",
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { md: 10, lg: 14 } as const;
