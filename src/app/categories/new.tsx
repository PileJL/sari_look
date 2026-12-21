import { router, Stack } from "expo-router";
import { DoneButton } from "@/components/form";
import { CategoryForm } from "@/components/category-form";

export default function NewCategory() {
  return (
    <>
      <Stack.Screen options={{ headerRight: () => <DoneButton onPress={() => router.back()} /> }} />
      <CategoryForm />
    </>
  );
}
