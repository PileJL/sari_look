import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useRef, useState } from "react";
import { Alert, type TextInputInstance } from "react-native";
import { Button, type FormNotice, FormBody, Notice, TextField } from "@/components/form";
import { errorMessage } from "@/lib/errors";
import { type Category, useDeleteCategory, useSaveCategory } from "@/lib/store-data";

export function CategoryForm({ category }: { category?: Category }) {
  const save = useSaveCategory(category?.id);
  const remove = useDeleteCategory(category?.id ?? "");
  const [name, setName] = useState(category?.name ?? "");
  const [notice, setNotice] = useState<FormNotice | null>(null);
  const nameInput = useRef<TextInputInstance>(null);

  function setError(text: string) {
    setNotice({ kind: "error", text, id: Date.now() });
  }

  async function handleSave() {
    if (save.isPending) return;
    if (!name.trim()) return setError("Enter the category name.");
    setNotice(null);
    const saved = name.trim();
    try {
      await save.mutateAsync(saved);
      if (category) return router.back();

      // Adding: stay here so the next category can be typed right away.
      setName("");
      setNotice({ kind: "success", text: `Added category "${saved}"`, id: Date.now() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      nameInput.current?.focus();
    } catch (saveError) {
      setError(errorMessage(saveError));
    }
  }

  function handleDelete() {
    if (!category) return;
    Alert.alert(
      "Delete category?",
      `Items in "${category.name}" won't be deleted. They'll move to "No category".`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await remove.mutateAsync();
              router.back();
            } catch (deleteError) {
              setError(errorMessage(deleteError));
            }
          },
        },
      ],
    );
  }

  return (
    <FormBody>
      <Notice notice={notice} />
      <TextField
        ref={nameInput}
        label="Category name"
        value={name}
        onChangeText={setName}
        placeholder="Drinks, Snacks, Yelo…"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={handleSave}
        // When adding, keep the keyboard up after "done" so the next name can be typed.
        submitBehavior={category ? "blurAndSubmit" : "submit"}
      />
      <Button title={category ? "Save" : "Add category"} onPress={handleSave} loading={save.isPending} />
      {category ? (
        <Button title="Delete category" variant="danger" onPress={handleDelete} loading={remove.isPending} />
      ) : null}
    </FormBody>
  );
}
