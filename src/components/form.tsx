import type { ReactNode, Ref } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@/components/icon";
import { radius, spacing, useColors } from "@/constants/theme";

export function FormScreen({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text> : null}
          <View style={styles.fields}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Scrollable container for forms inside a screen that already has a header. */
export function FormBody({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function TextField({ label, ref, ...props }: TextInputProps & { label: string; ref?: Ref<TextInputInstance> }) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
        {...props}
      />
    </View>
  );
}

export function Button({
  title,
  onPress,
  loading,
  variant = "primary",
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: "primary" | "plain" | "danger";
}) {
  const colors = useColors();
  const primary = variant === "primary";
  const textColor = primary ? colors.primaryText : variant === "danger" ? colors.danger : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && { backgroundImage: colors.gradient, boxShadow: colors.heroShadow },
        variant === "danger" && { backgroundColor: colors.dangerSurface },
        { opacity: pressed || loading ? 0.7 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  const colors = useColors();
  if (!message) return null;
  return (
    <Text style={[styles.error, { color: colors.danger, backgroundColor: colors.dangerSurface }]}>{message}</Text>
  );
}

/** Header button that closes an add screen, which stays open after each save. */
export function DoneButton({ onPress }: { onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={12} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
      <Text style={[styles.done, { color: colors.primary }]}>Done</Text>
    </Pressable>
  );
}

export type FormNotice = { kind: "success" | "error"; text: string; id: number };

/** Result of the last save: green when it worked, red when it didn't. */
export function Notice({ notice }: { notice: FormNotice | null }) {
  const colors = useColors();
  if (!notice) return null;
  const success = notice.kind === "success";
  const color = success ? colors.success : colors.danger;
  return (
    <Animated.View
      // A new id replays the animation, so adding two items in a row still shows a fresh message.
      key={notice.id}
      entering={FadeInDown.duration(220)}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: success ? colors.successSoft : colors.dangerSurface }]}
    >
      <Icon name={success ? "check" : "close"} size={20} color={color} />
      <Text style={[styles.noticeText, { color }]}>{notice.text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1, justifyContent: "center", padding: spacing.xl },
  title: { fontSize: 32, fontWeight: "800" },
  subtitle: { fontSize: 16, marginTop: spacing.sm },
  body: { padding: spacing.xl, gap: spacing.lg },
  fields: { marginTop: spacing.xxl, gap: spacing.lg },
  field: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: "600" },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md + 2, fontSize: 16 },
  button: { minHeight: 54, borderRadius: radius.md, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.lg },
  buttonText: { fontSize: 16, fontWeight: "700" },
  done: { fontSize: 17, fontWeight: "700" },
  notice: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderRadius: radius.md, padding: spacing.md },
  noticeText: { flex: 1, fontSize: 15, fontWeight: "600" },
  error: { borderRadius: radius.md, padding: spacing.md, fontSize: 14 },
});
